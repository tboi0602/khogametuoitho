package net.play5d.game.bvn.win.ctrls
{
   import flash.utils.ByteArray;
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

      public function reset():void
      {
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

      public function render():Boolean
      {
         if(!enabled) return true;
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
            input.socket_input_p2.setSocketData(pair[1]);
            frame = (frame + 1) & 65535;
         }
         // Keep sampling during a stall. Retry frame zero if the host is loading.
         if(pair || keys != lastKeys || ++waiting >= 3)
         {
            var packet:ByteArray = new ByteArray();
            packet.writeByte(8);
            packet.writeShort(frame);
            packet.writeShort(keys);
            LANClientCtrl.I.sendUDP(packet);
            waiting = 0;
            lastKeys = keys;
         }
         return pair != null;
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
