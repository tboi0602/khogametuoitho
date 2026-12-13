package net.play5d.game.bvn.win.ctrls
{
   import flash.utils.ByteArray;
   import flash.events.KeyboardEvent;
   import flash.events.Event;
   import flash.display.MovieClip;
   import flash.display.Stage;
   import flash.external.ExternalInterface;
   import net.play5d.game.bvn.MainGame;
   import net.play5d.game.bvn.utils.KeyBoarder;
   import net.play5d.game.bvn.ctrl.game_ctrls.GameCtrl;
   import net.play5d.game.bvn.data.GameRunDataVO;
   import net.play5d.game.bvn.fighter.FighterMain;
   import net.play5d.game.bvn.win.input.InputManager;

   public class LockFrameClientLogic
   {
      public var enabled:Boolean = true;
      private var frame:int = 0;
      private var updates:Object = {};
      private var states:Object = {};
      private var lastKeys:int = -1;
      private var waiting:int = 0;
      private var listening:Boolean = false;
      private var normalRate:Number = 0;
      private var sequence:int = 0;
      private var confirmed:int = 0;
      private var view:MovieClip;
      private var screen:Stage;
      private var baseX:Number;
      private var baseY:Number;
      private var projected:Boolean = false;

      public function reset():void
      {
         detachView();
         sequence = confirmed = 0;
         KeyBoarder.unListen(onKey);
         listening = false;
         catchUp(false);
         frame = 0;
         updates = {};
         states = {};
         lastKeys = -1;
         waiting = 0;
      }

      public function dispose():void
      {
         reset();
      }

      private function readFrame(packet:ByteArray, opcode:int, size:int):int
      {
         if(!enabled || !packet || packet.length != size) return -1;
         packet.position = 0;
         if(packet.readUnsignedByte() != opcode) return -1;
         var number:int = packet.readUnsignedShort();
         return ((number - frame) & 65535) < 12 ? number : -1;
      }

      public function receiveUpdate(packet:ByteArray):Boolean
      {
         var number:int = readFrame(packet,9,7);
         if(number < 0) return false;
         updates[number] = [packet.readUnsignedShort(),packet.readUnsignedShort()];
         return true;
      }

      public function receiveSyncUpdate(packet:ByteArray):Boolean
      {
         var number:int = readFrame(packet,10,38);
         if(number < 0) return false;
         // Apply this before simulating its tick, never on arrival over older inputs.
         states[number] = packet;
         return true;
      }

      public function hasPendingFrame():Boolean
      {
         return updates[frame] != null;
      }

      private function catchUp(queued:Boolean):void
      {
         if(!MainGame.I || !MainGame.I.stage) return;
         // Drain jitter bursts without skipping any simulation steps.
         if(queued && !normalRate)
         {
            normalRate = MainGame.I.stage.frameRate;
            MainGame.I.stage.frameRate = Math.min(normalRate * 1.5,60);
         }
         else if(!queued && normalRate)
         {
            MainGame.I.stage.frameRate = normalRate;
            normalRate = 0;
         }
      }

      private function onKey(event:KeyboardEvent):void
      {
         if(!enabled) return;
         var input:InputManager = InputManager.I;
         input.socket_input_p2.resetInput();
         var keys:int = input.socket_input_p2.getSocketData();
         if(keys != lastKeys) sendInput(keys);
      }

      private function sendInput(keys:int):void
      {
         var packet:ByteArray = new ByteArray();
         packet.writeByte(8);
         packet.writeShort(frame);
         // SocketInput uses ten bits. Echo the upper six on the host to
         // distinguish identical masks before and after a quick release.
         sequence = (sequence + 1) & 63;
         packet.writeShort((sequence << 10) | (keys & 1023));
         LANClientCtrl.I.sendUDP(packet);
         waiting = 0;
         lastKeys = keys;
      }

      public function render():Boolean
      {
         if(!enabled) return true;
         if(!listening)
         {
            KeyBoarder.listen(onKey);
            listening = true;
         }
         var input:InputManager = InputManager.I;
         input.socket_input_p2.resetInput();
         var keys:int = input.socket_input_p2.getSocketData();
         var pair:Array = updates[frame];
         if(pair)
         {
            if(states[frame]) applyState(states[frame]);
            delete states[frame];
            delete updates[frame];
            input.socket_input_p1.setSocketData(pair[0]);
            confirmed = pair[1] >>> 10;
            input.socket_input_p2.setSocketData(pair[1] & 1023);
            frame = (frame + 1) & 65535;
         }
         catchUp(hasPendingFrame());
         // Keep sampling during a stall. Retry frame zero if the host is loading.
         if(pair || keys != lastKeys || ++waiting >= 3)
         {
            sendInput(keys);
         }
         var fighter:FighterMain = GameCtrl.I.gameRunData.p2FighterGroup.currentFighter;
         var clip:MovieClip = fighter && GameCtrl.I.actionEnable ? fighter.mc : null;
         if(clip != view || (clip && clip.stage != screen))
         {
            detachView();
            if(clip && clip.stage && ExternalInterface.available)
            {
               screen = clip.stage;
               view = clip;
               screen.addEventListener(Event.ENTER_FRAME,restoreView,false,1000);
               screen.addEventListener(Event.EXIT_FRAME,predictView);
            }
         }
         return pair != null;
      }

      private function detachView():void
      {
         if(!screen) return;
         restoreView(null);
         screen.removeEventListener(Event.ENTER_FRAME,restoreView);
         screen.removeEventListener(Event.EXIT_FRAME,predictView);
         screen = null;
         view = null;
         ExternalInterface.call("bvnRollbackReset");
      }

      // Never expose speculative coordinates to collision checks or hit scripts.
      private function restoreView(event:Event):void
      {
         if(!projected) return;
         view.x = baseX;
         view.y = baseY;
         projected = false;
      }

      private function predictView(event:Event):void
      {
         restoreView(null);
         var ctrl:GameCtrl = GameCtrl.I;
         var fighter:FighterMain = ctrl.gameRunData.p2FighterGroup.currentFighter;
         if(!enabled || !ctrl.actionEnable || !fighter || fighter.mc != view || !fighter.isAlive)
         {
            detachView();
            return;
         }
         var map:Object = ctrl.gameState ? ctrl.gameState.getMap() : null;
         var opponent:FighterMain = ctrl.gameRunData.p1FighterGroup.currentFighter;
         baseX = view.x;
         baseY = view.y;
         var position:Array = ExternalInterface.call("bvnRollback",sequence,confirmed,lastKeys,
            baseX,baseY,fighter.speed,fighter.jumpPower,fighter.actionState,fighter.isInAir,
            fighter.getVecY(),fighter.direct,fighter.energy,opponent ? opponent.x : baseX,
            map ? map.left + 10 : baseX - 40,map ? map.right - 10 : baseX + 40) as Array;
         if(!position || position.length != 2 || !isFinite(position[0]) || !isFinite(position[1])) return;
         view.x = position[0];
         view.y = position[1];
         projected = true;
      }

      private function applyState(packet:ByteArray):void
      {
         var game:GameRunDataVO = GameCtrl.I.gameRunData;
         packet.position = 3;
         if(game.round != packet.readUnsignedByte()) return;
         game.gameTime = packet.readShort();
         readFighter(packet,game.p1FighterGroup.currentFighter);
         readFighter(packet,game.p2FighterGroup.currentFighter);
      }

      private function readFighter(packet:ByteArray, fighter:FighterMain):void
      {
         fighter.hp = packet.readFloat();
         fighter.qi = packet.readFloat();
         fighter.x = packet.readFloat();
         fighter.y = packet.readFloat();
         if(fighter.hp > 0 && !fighter.isAlive) fighter.relive();
      }
   }
}
