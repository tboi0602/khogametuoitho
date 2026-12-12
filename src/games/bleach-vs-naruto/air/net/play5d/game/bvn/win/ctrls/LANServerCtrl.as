package net.play5d.game.bvn.win.ctrls
{
   import net.play5d.game.bvn.state.LoadingState;
   import flash.utils.clearTimeout;
   import flash.utils.setTimeout;
   import net.play5d.game.bvn.MainGame;
   import net.play5d.game.bvn.ctrl.game_ctrls.GameCtrl;
   import net.play5d.game.bvn.data.GameRunDataVO;
   import net.play5d.game.bvn.events.GameEvent;
   import net.play5d.game.bvn.fighter.FighterMain;
   import net.play5d.game.bvn.interfaces.GameInterface;
   import net.play5d.game.bvn.state.GameState;
   import net.play5d.game.bvn.ui.GameUI;
   import net.play5d.game.bvn.win.data.ClientVO;
   import net.play5d.game.bvn.win.data.HostVO;
   import net.play5d.game.bvn.win.input.InputManager;
   import net.play5d.game.bvn.win.sockets.SocketServer;
   import net.play5d.game.bvn.win.sockets.events.SocketEvent;
   import net.play5d.game.bvn.win.sockets.udp.UDPDataVO;
   import net.play5d.game.bvn.win.sockets.udp.UDPSocket;
   import net.play5d.game.bvn.win.utils.JsonUtils;
   import net.play5d.game.bvn.win.utils.LANUtils;
   import net.play5d.game.bvn.win.utils.LockFrameLogic;
   import net.play5d.game.bvn.win.utils.SocketMsgFactory;
   import net.play5d.game.bvn.win.views.lan.LANGameState;
   import net.play5d.game.bvn.win.views.lan.LANRoomState;
   
   import flash.utils.ByteArray;
   import flash.external.ExternalInterface;
   public class LANServerCtrl
   {
      private static var singleton:LANServerCtrl;
      public var active:Boolean;
      private var _selectLogic:SelectFighterServerLogic;
      private var _connGameLogic:LockFrameServerLogic;
      public static function get I():LANServerCtrl {
         if(!singleton) singleton = new LANServerCtrl();
         return singleton;
      }
      public function gameStart():void {
         active = true;
         _selectLogic = new SelectFighterServerLogic();
         _selectLogic.init();
         _connGameLogic = new LockFrameServerLogic();
         GameInterface.instance.updateInputConfig();
         LockFrameLogic.I.initServer();
         LANUtils.updateParams();
         // In 1v1 each machine loads its own two fighters, then the frame handshake gates play.
         LoadingState.AUTO_START_GAME = true;
         ExternalInterface.addCallback("bvnPacket", receivePacket);
         GameEvent.addEventListener("GAME_START", onGameStart);
         GameEvent.addEventListener("ROUND_START", onRoundStart);
         GameEvent.addEventListener("ROUND_END",onGameRoundEnd);
         GameEvent.addEventListener("GAME_END",onGameEnd);
      }
      public function sendTCP(packet:Object):void {
         trace("BVN_NET " + JSON.stringify(packet));
      }
      public function sendUDP(packet:Object):void {
         var bytes:ByteArray=packet as ByteArray;
         var fields:Array=["FRAME"];
         bytes.position=0;
         while(bytes.bytesAvailable>0) fields.push(bytes.readUnsignedByte());
         sendTCP(fields);
      }
      private function receivePacket(value:String):void {
         var packet:Array=JSON.parse(value) as Array;
         if(packet[0]=="SELECT"){
            _selectLogic.receiveSelect(packet);
            return;
         }
         var bytes:ByteArray = new ByteArray();
         for(var i:int=1;i<packet.length;i++) bytes.writeByte(int(packet[i]));
         _connGameLogic.receiveInput(bytes);
      }
      public function renderGame():Boolean {
         if(MainGame.stageCtrl.currentStage is GameState) return _connGameLogic.render();
         InputManager.I.socket_input_p1.freeRender();
         return true;
      }
      private function onRoundStart(event:GameEvent):void { _connGameLogic.enabled=true; }
      private function onGameStart(event:GameEvent):void {
         _connGameLogic.reset();
         _connGameLogic.enabled=true;
         trace("BVN_STARTED");
      }
      private function onGameRoundEnd(param1:GameEvent) : void
      {
         var _loc3_:GameRunDataVO = GameCtrl.I.gameRunData;
         var _loc4_:FighterMain = _loc3_.p1FighterGroup.currentFighter;
         var _loc2_:FighterMain = _loc3_.p2FighterGroup.currentFighter;
         var _loc5_:Array = ["SYNC",7,_loc3_.round,_loc3_.isTimerOver,_loc3_.isDrawGame,_loc4_.hp << 0,_loc2_.hp << 0];
         this.sendTCP(_loc5_);
         this._connGameLogic.enabled = false;
         this._connGameLogic.reset();
      }
      
      private function onGameEnd(param1:GameEvent) : void
      {
         this._connGameLogic.enabled = false;
         this._connGameLogic.reset();
         var _loc2_:Array = ["SYNC",4];
         this.sendTCP(_loc2_);
      }
      
   }
}
