package net.play5d.game.bvn.win.ctrls
{
   import flash.utils.ByteArray;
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
      private var stalled:Boolean = false;

      public function reset():void
      {
         frame = 0;
         acknowledged = -1;
         guestKeys = 0;
         changes = [];
         stalled = false;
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

         // Preserve press/release edges even when several packets arrive together.
         var last:int = changes.length ? changes[changes.length - 1] : guestKeys;
         if(keys != last)
         {
            if(changes.length >= 12) changes.shift();
            changes.push(keys);
         }
         return true;
      }

      public function render():Boolean
      {
         if(!enabled) return true;
         var input:InputManager = InputManager.I;
         if(stalled) input.socket_input_p1.renderInput();
         else input.socket_input_p1.resetInput();
         stalled = acknowledged < 0 || frame - acknowledged >= windowSize;
         if(stalled) return false;

         var hostKeys:int = input.socket_input_p1.getSocketData();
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
         input.socket_input_p2.setSocketData(guestKeys);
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
