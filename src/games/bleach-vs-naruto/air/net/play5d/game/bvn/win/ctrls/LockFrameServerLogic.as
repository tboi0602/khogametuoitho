package net.play5d.game.bvn.win.ctrls
{
   import flash.utils.ByteArray;
   import flash.events.KeyboardEvent;
   import net.play5d.game.bvn.utils.KeyBoarder;
   import net.play5d.game.bvn.ctrl.game_ctrls.GameCtrl;
   import net.play5d.game.bvn.data.GameRunDataVO;
   import net.play5d.game.bvn.fighter.FighterMain;
   import net.play5d.game.bvn.win.input.InputManager;

   public class LockFrameServerLogic
   {
      public var enabled:Boolean = true;
      private var frame:int = 0;
      private var acknowledged:int = -1;
      private var windowSize:int = 4;
      private var guestKeys:int = 0;
      private var changes:Array = [];
      private var hostKeys:int = 0;
      private var localChanges:Array = [];
      private var listening:Boolean = false;

      public function reset():void
      {
         frame = 0;
         acknowledged = -1;
         guestKeys = 0;
         changes = [];
         hostKeys = 0;
         localChanges = [];
         KeyBoarder.unListen(onKey);
         listening = false;
      }

      public function dispose():void
      {
         reset();
      }

      public function receiveInput(packet:ByteArray):Boolean
      {
         if(!enabled || !packet || packet.length < 5) return false;
         packet.position = 0;
         if(packet.readUnsignedByte() != 8) return false;
         var received:int = packet.readUnsignedShort();
         var keys:int = packet.readUnsignedShort();
         // Absolute frame numbers wrap on the wire in unlimited matches.
         var behind:int = (frame - received) & 65535;
         if(behind > 12 || (acknowledged < 0 && received != 0)) return false;
         if(frame - behind < acknowledged) return false;
         acknowledged = frame - behind;
         if(packet.bytesAvailable > 0) windowSize = Math.max(2,Math.min(12,packet.readUnsignedByte()));

         // Preserve the guest's sample number until that exact input is used.
         if(!changes.length && (guestKeys & 1023) == (keys & 1023)) guestKeys = keys;
         else enqueue(changes,guestKeys,keys);
         return true;
      }

      private function enqueue(queue:Array, applied:int, keys:int):void
      {
         var last:int = (queue.length ? queue[queue.length - 1] : applied) & 1023;
         var mask:int = keys & 1023;
         if(mask == last)
         {
            if(queue.length) queue[queue.length - 1] = keys;
            return;
         }
         // Combine a chord such as S then I within one tick. Never merge
         // across a release: J, up, J must remain two distinct presses.
         var previous:int = (queue.length > 1 ? queue[queue.length - 2] : applied) & 1023;
         if(queue.length && (last & previous) == previous && (last & mask) == last)
         {
            queue[queue.length - 1] = keys;
            return;
         }
         if(queue.length >= 12) queue.shift();
         queue.push(keys);
      }

      private function onKey(event:KeyboardEvent):void
      {
         if(!enabled) return;
         var input:InputManager = InputManager.I;
         input.socket_input_p1.resetInput();
         enqueue(localChanges,hostKeys,input.socket_input_p1.getSocketData());
      }

      public function render():Boolean
      {
         if(!enabled) return true;
         var input:InputManager = InputManager.I;
         if(!listening)
         {
            KeyBoarder.listen(onKey);
            listening = true;
         }
         onKey(null);
         if(acknowledged < 0 || frame - acknowledged >= windowSize) return false;
         if(localChanges.length) hostKeys = localChanges.shift();
         if(changes.length) guestKeys = changes.shift();
         if(frame % 30 == 0 && GameCtrl.I.actionEnable) sendState();

         // The reliable ordered channel delivers exactly one input pair per tick.
         var packet:ByteArray = new ByteArray();
         packet.writeByte(9);
         packet.writeShort(frame);
         packet.writeShort(hostKeys);
         packet.writeShort(guestKeys);
         LANServerCtrl.I.sendUDP(packet);
         input.socket_input_p1.setSocketData(hostKeys);
         input.socket_input_p2.setSocketData(guestKeys & 1023);
         frame++;
         return true;
      }

      private function sendState():void
      {
         var game:GameRunDataVO = GameCtrl.I.gameRunData;
         var packet:ByteArray = new ByteArray();
         packet.writeByte(10);
         packet.writeShort(frame);
         packet.writeByte(game.round);
         packet.writeShort(game.gameTime);
         writeFighter(packet,game.p1FighterGroup.currentFighter);
         writeFighter(packet,game.p2FighterGroup.currentFighter);
         LANServerCtrl.I.sendUDP(packet);
      }

      private function writeFighter(packet:ByteArray, fighter:FighterMain):void
      {
         packet.writeFloat(fighter.hp);
         packet.writeFloat(fighter.qi);
         packet.writeFloat(fighter.x);
         packet.writeFloat(fighter.y);
      }
   }
}
