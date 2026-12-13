package net.play5d.game.bvn.win.ctrls
{
   import flash.events.TimerEvent;
   import flash.text.TextField;
   import flash.text.TextFormat;
   import flash.utils.Timer;
   import flash.utils.clearTimeout;
   import flash.utils.setTimeout;
   import net.play5d.game.bvn.MainGame;
   import net.play5d.game.bvn.ctrl.game_ctrls.GameCtrl;
   import net.play5d.game.bvn.events.GameEvent;
   import net.play5d.game.bvn.interfaces.GameInterface;
   import net.play5d.game.bvn.state.GameState;
   import net.play5d.game.bvn.state.LoadingState;
   import net.play5d.game.bvn.state.SelectFighterStage;
   import net.play5d.game.bvn.ui.GameUI;
   import net.play5d.game.bvn.win.data.HostVO;
   import net.play5d.game.bvn.win.data.LanGameModel;
   import net.play5d.game.bvn.win.input.InputManager;
   import net.play5d.game.bvn.win.sockets.SocketClient;
   import net.play5d.game.bvn.win.sockets.events.SocketEvent;
   import net.play5d.game.bvn.win.sockets.udp.UDPDataVO;
   import net.play5d.game.bvn.win.sockets.udp.UDPSocket;
   import net.play5d.game.bvn.win.utils.JsonUtils;
   import net.play5d.game.bvn.win.utils.LANUtils;
   import net.play5d.game.bvn.win.utils.LockFrameLogic;
   import net.play5d.game.bvn.win.utils.SocketMsgFactory;
   import net.play5d.game.bvn.win.views.lan.LANGameState;
   import net.play5d.game.bvn.win.views.lan.LANRoomState;
   import net.play5d.kyo.utils.setFrameOut;
   
   import flash.utils.ByteArray;
   import flash.external.ExternalInterface;
   public class LANClientCtrl
   {
      private static var singleton:LANClientCtrl;
      public var active:Boolean;
      private var _selectLogic:SelectFighterClientLogic;
      private var _connGameLogic:LockFrameClientLogic;
      private var pendingFinish:Array;
      public static function get I():LANClientCtrl {
         if(!singleton) singleton = new LANClientCtrl();
         return singleton;
      }
      public function gameStart():void {
         active = true;
         _selectLogic = new SelectFighterClientLogic();
         _selectLogic.init();
         _connGameLogic = new LockFrameClientLogic();
         GameInterface.instance.updateInputConfig();
         LockFrameLogic.I.initClient();
         LANUtils.updateParams();
         // In 1v1 each machine loads its own two fighters, then the frame handshake gates play.
         LoadingState.AUTO_START_GAME = true;
         ExternalInterface.addCallback("bvnPacket", receivePacket);
         GameEvent.addEventListener("GAME_START", onGameStart);
         GameEvent.addEventListener("ROUND_START", onRoundStart);
         GameCtrl.I.autoEndRoundAble=false;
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
         if(packet[0]=="SYNC"){
            // The ordered channel delivers the final inputs before the result.
            if(packet[1]==7 && _connGameLogic.hasPendingFrame()) pendingFinish=packet;
            else finish(packet);
            return;
         }
         var bytes:ByteArray = new ByteArray();
         for(var i:int=1;i<packet.length;i++) bytes.writeByte(int(packet[i]));
         if(packet[1]==9) _connGameLogic.receiveUpdate(bytes);
         else if(packet[1]==10) _connGameLogic.receiveSyncUpdate(bytes);
      }
      private function finish(packet:Array):void {
         pendingFinish=null;
         _connGameLogic.enabled=false;
         _connGameLogic.reset();
         if(packet[1]==7) syncRoundFinish(packet);
         if(packet[1]==4) syncGameFinish();
      }
      public function renderGame():Boolean {
         if(pendingFinish && !_connGameLogic.hasPendingFrame()) finish(pendingFinish);
         if(MainGame.stageCtrl.currentStage is GameState) return _connGameLogic.render();
         InputManager.I.socket_input_p2.freeRender();
         return true;
      }
      private function onRoundStart(event:GameEvent):void { _connGameLogic.enabled=true; }
      private function onGameStart(event:GameEvent):void {
         pendingFinish=null;
         _connGameLogic.reset();
         _connGameLogic.enabled=true;
         trace("BVN_STARTED");
      }
      private var _syncErrorTimes:int;
      private var _syncRoundFinishInt:int;
      private var _syncGameFinishInt:int;
      public function updateDelay(value:int):void {}
      public function syncError(retry:Boolean=false):void { trace("BVN_SYNC_ERROR"); }
      private function syncRoundFinish(param1:Array) : void
      {
         var _loc7_:* = null;
         var _loc5_:* = null;
         var _loc3_:* = null;
         var _loc9_:* = null;
         var _loc10_:int = int(param1[2]);
         var _loc4_:Boolean = Boolean(param1[3]);
         var _loc6_:Boolean = Boolean(param1[4]);
         var _loc2_:int = int(param1[5]);
         var _loc8_:int = int(param1[6]);
         try
         {
            if(GameCtrl.I.gameRunData.round != _loc10_)
            {
               this.syncError(true);
               clearTimeout(this._syncRoundFinishInt);
               this._syncRoundFinishInt = int(setTimeout(this.syncRoundFinish,500,param1));
               return;
            }
            if(_loc4_)
            {
               GameCtrl.I.gameRunData.isTimerOver = true;
               GameCtrl.I.gameRunData.gameTime = 0;
            }
            _loc7_ = GameCtrl.I.gameRunData.p1FighterGroup.currentFighter;
            _loc5_ = GameCtrl.I.gameRunData.p2FighterGroup.currentFighter;
            _loc7_.hp = _loc2_;
            _loc5_.hp = _loc8_;
            if(_loc6_)
            {
               GameCtrl.I.drawGame();
            }
            else
            {
               if(_loc7_.hp > _loc5_.hp)
               {
                  _loc9_ = _loc7_;
                  _loc3_ = _loc5_;
               }
               else
               {
                  _loc9_ = _loc5_;
                  _loc3_ = _loc7_;
               }
               if(!_loc4_)
               {
                  _loc3_.die();
               }
               GameCtrl.I.doGameEnd(_loc9_,_loc3_);
            }
            this._syncErrorTimes = 0;
            return;
         }
         catch(e:Error)
         {
            trace(e);
            this.syncError(true);
            clearTimeout(this._syncRoundFinishInt);
            this._syncRoundFinishInt = int(setTimeout(this.syncRoundFinish,500,param1));
            return;
         }
      }
      
      private function syncGameFinish() : void
      {
         this._connGameLogic.enabled = false;
         this._connGameLogic.reset();
         if(GameCtrl.I.fightFinished)
         {
            return;
         }
         try
         {
            GameCtrl.I.fightFinish();
            return;
         }
         catch(e:Error)
         {
            this.syncError(true);
            clearTimeout(this._syncGameFinishInt);
            this._syncGameFinishInt = int(setTimeout(this.syncGameFinish,500));
            return;
         }
      }
      
      public function resetSyncError() : void
      {
         this._syncErrorTimes = 0;
      }
      
   }
}
