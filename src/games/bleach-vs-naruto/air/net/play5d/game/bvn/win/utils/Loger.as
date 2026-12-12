package net.play5d.game.bvn.win.utils {
   import net.play5d.game.bvn.interfaces.ILoger;
   public class Loger implements ILoger {
      public function Loger() { super(); }
      public function log(param1:String):void { trace(param1); }
   }
}
