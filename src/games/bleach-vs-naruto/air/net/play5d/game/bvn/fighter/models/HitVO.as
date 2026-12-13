package net.play5d.game.bvn.fighter.models
{
   import flash.geom.Rectangle;
   import flash.utils.Dictionary;
   import net.play5d.game.bvn.ctrl.GameLogic;
   import net.play5d.game.bvn.fighter.Bullet;
   import net.play5d.game.bvn.fighter.FighterActionState;
   import net.play5d.game.bvn.fighter.FighterMain;
   import net.play5d.game.bvn.fighter.events.FighterEventDispatcher;
   import net.play5d.game.bvn.interfaces.IGameSprite;
   import net.play5d.kyo.utils.KyoUtils;

   public class HitVO
   {
      // Share a move across its hit boxes, summons and delayed projectiles.
      private static var moves:Dictionary = new Dictionary(true);
      private static var pending:Array = [];

      public static function resetMoves() : void
      {
         moves = new Dictionary(true);
         pending = [];
      }

      public static function beginMove(source:IGameSprite, kind:String, superMove:Boolean = false) : void
      {
         var damage:int = 40;
         if(kind == "skill") damage = 60;
         if(kind == "assist") damage = 80;
         if(kind == "ultimate") damage = superMove ? 300 : 160;
         if(kind == "burst") damage = 50;
         moves[source] = {damage:damage, kind:kind, shots:0, targets:new Dictionary(true)};
      }

      public static function inheritMove(child:IGameSprite, source:IGameSprite) : void
      {
         var move:Object = moves[source];
         if(move && child is Bullet) move.shots++;
         moves[child] = move;
      }

      public static function isUltimateSource(source:IGameSprite) : Boolean
      {
         var move:Object = moves[source];
         return move != null && move.kind == "ultimate";
      }

      public static function balanceHit(contact:Object, source:IGameSprite, target:IGameSprite) : void
      {
         if(!(target is FighterMain)) return;
         var original:HitVO = contact.hitVO;
         // Hit definitions are reused by subsequent attacks.
         var hit:HitVO = original.clone();
         contact.hitVO = hit;
         hit.allowFlash = isUltimateSource(source);
         if(original.power <= 0) return;
         hit.powerRate = 1;
         var move:Object = moves[source];
         if(!move)
         {
            beginMove(source,"attack");
            move = moves[source];
         }
         var share:Object = move.targets[target];
         if(!share)
         {
            share = {remaining:move.damage, hits:0, count:0};
            if(source is Bullet && Bullet(source).hitTimes > 1)
            {
               share.count = Bullet(source).hitTimes;
            }
            move.targets[target] = share;
         }
         hit.power = nextDamage(move,share,source,hit);
         if(hit.power > 0)
         {
            contact.beforeHP = FighterMain(target).hp;
            contact.share = share;
            contact.move = move;
         }
      }

      private static function nextDamage(move:Object, share:Object, source:IGameSprite, hit:HitVO) : int
      {
         if(share.remaining == 0 || move.kind == "burst") return share.remaining;
         if(share.count > 0)
         {
            var hitsLeft:int = Math.max(1,share.count - share.hits);
            return Math.max(1,Math.floor(share.remaining / hitsLeft));
         }
         // Separate shots have no declared count. Keep a reserve for long flurries.
         if(share.hits < 2) return Math.floor(move.damage / 3);
         if(hit.hurtType == 1 || (source is Bullet && move.shots == 3)) return share.remaining;
         return Math.ceil(share.remaining / 3);
      }

      public static function recordHit(contact:Object, target:IGameSprite) : void
      {
         if(!contact.share) return;
         var fighter:FighterMain = target as FighterMain;
         var loss:Number = contact.beforeHP - fighter.hp;
         if(loss <= 0) return;
         var share:Object = contact.share;
         var amount:int = contact.hitVO.power;
         share.remaining -= amount;
         share.hits++;
         // Carry the guard reduction through to the last instalment.
         share.rate = Math.min(1,Math.round(100 * loss / amount) / 100);
         if(share.hits == 1 && share.remaining > 0)
         {
            pending.push({move:contact.move, target:fighter, share:share});
         }
      }

      private static function active(move:Object, sprites:Vector.<IGameSprite>) : Boolean
      {
         for each(var sprite:IGameSprite in sprites)
         {
            if(moves[sprite] != move || sprite.isDestoryed()) continue;
            if(!(sprite is FighterMain)) return true;
            var state:int = FighterMain(sprite).actionState;
            if(FighterActionState.isAttacking(state) || state == FighterActionState.DASH_ING ||
               state == FighterActionState.WAN_KAI_ING) return true;
         }
         return false;
      }

      public static function finishMoves(sprites:Vector.<IGameSprite>) : void
      {
         for(var i:int = pending.length - 1; i >= 0; i--)
         {
            var entry:Object = pending[i];
            var target:FighterMain = entry.target;
            var share:Object = entry.share;
            if(!target.isAlive || sprites.indexOf(target) < 0 || share.remaining == 0)
            {
               pending.splice(i,1);
               continue;
            }
            if(active(entry.move,sprites)) continue;
            pending.splice(i,1);
            target.loseHp(share.remaining * share.rate);
            share.remaining = 0;
            if(GameLogic.checkFighterDie(target))
            {
               FighterEventDispatcher.dispatchEvent(target,"DIE");
               target.isAlive = false;
               return;
            }
         }
      }

      public var id:String;

      public var owner:IGameSprite;

      public var allowFlash:Boolean = false;

      public var power:Number = 0;

      public var powerRate:Number = 1;

      public var hitType:int = 1;

      public var isBreakDef:Boolean = false;

      public var hitx:Number = 0;

      public var hity:Number = 0;

      public var hurtTime:Number = 300;

      public var hurtType:int = 0;

      public var checkDirect:Boolean = true;

      public var currentArea:Rectangle;

      private var _cloneKey:Array = ["id","owner","power","powerRate","hitType","isBreakDef","hitx","hity","hurtTime","hurtType","currentArea","checkDirect"];

      public function HitVO(param1:Object = null)
      {
         super();
         if(param1)
         {
            KyoUtils.setValueByObject(this,param1);
         }
         if(hitType == 1)
         {
            if(hurtTime < 100)
            {
               hurtTime = 100;
            }
         }
      }

      public function clone() : HitVO
      {
         var _loc1_:HitVO = new HitVO();
         KyoUtils.cloneValue(_loc1_,this,_cloneKey);
         return _loc1_;
      }

      public function isBisha() : Boolean
      {
         if(id == null)
         {
            return false;
         }
         return id.indexOf("bs") != -1 || id.indexOf("sbs") != -1 || id.indexOf("cbs") != -1 || id.indexOf("kbs") != -1;
      }

      public function isCatch() : Boolean
      {
         return hitType == 11 && isBreakDef;
      }

      public function getDamage() : int
      {
         return power * powerRate;
      }
   }
}
