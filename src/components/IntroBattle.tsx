import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { getImageAsset } from '../systems/contentLoader';
import { audioFx } from '../systems/audioFx';

/**
 * Cold open: a fight the hero cannot win. Its one job is to teach the double-tap dash.
 * Kept separate from RiftScene so the stage rules stay untouched.
 */
type Hint = 'move' | 'dash' | null;

const DASH_MS = 190;
const DASH_SPEED = 780;
const MOVE_SPEED = 190;
/** Wind-up of each dodgeable strike after the taught one; they get faster. */
const STRIKES_MS = [1150, 1000, 880, 760];

class IntroScene extends Phaser.Scene {
  onHint: (h: Hint) => void = () => {};
  onHp: (hp: number) => void = () => {};
  onDone: () => void = () => {};

  private hero!: Phaser.GameObjects.Sprite;
  private fx!: Phaser.GameObjects.Graphics;
  private hp = 100;
  private face = { x: 0, y: -1 };
  private drag: { x: number; y: number } | null = null;
  private move = { x: 0, y: 0 };
  private lastTap = { t: 0, x: 0, y: 0 };
  private downAt = 0;
  private dashLeft = 0;
  private dashDir = { x: 0, y: -1 };
  private zone: { x: number; y: number; r: number; left: number; total: number } | null = null;
  private strike = -1;
  private waitMs = 1800;
  private boltMs = 0;
  private teaching = false;
  private taught = false;
  private over = false;

  preload() {
    this.load.image('intro_floor', getImageAsset('arena_rift_ruins'));
    this.load.spritesheet('intro_hero', getImageAsset('sprite_hero'), { frameWidth: 160, frameHeight: 160 });
  }

  create() {
    const h = this.scale.height;
    if (this.textures.exists('intro_floor')) {
      this.add.tileSprite(210, h / 2, 420, h, 'intro_floor').setTileScale(0.62).setTint(0x8a6a78);
    }
    this.drawSovereign();
    this.fx = this.add.graphics().setDepth(5);
    this.hero = this.add.sprite(210, h * 0.72, 'intro_hero', 0).setDisplaySize(84, 84).setDepth(6);
    const frames = this.textures.get('intro_hero').frameTotal > 5 ? [1, 2] : [0, 1];
    if (!this.anims.exists('intro_walk')) {
      this.anims.create({
        key: 'intro_walk',
        frames: this.anims.generateFrameNumbers('intro_hero', { frames }),
        frameRate: 8,
        repeat: -1,
      });
    }

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const tap = this.lastTap;
      if (this.time.now - tap.t < 300 && Math.hypot(p.x - tap.x, p.y - tap.y) < 70) {
        this.dash(p.x - this.hero.x, p.y - this.hero.y);
        tap.t = 0;
      }
      this.downAt = this.time.now;
      this.drag = { x: p.x, y: p.y };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.drag || !p.isDown) return;
      const dx = p.x - this.drag.x;
      const dy = p.y - this.drag.y;
      const len = Math.hypot(dx, dy);
      this.move = len > 8 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const drag = this.drag;
      if (drag && this.time.now - this.downAt < 220 && Math.hypot(p.x - drag.x, p.y - drag.y) < 14) {
        this.lastTap = { t: this.time.now, x: p.x, y: p.y };
      }
      this.drag = null;
      this.move = { x: 0, y: 0 };
    });
    this.input.keyboard?.on('keydown-SPACE', () => this.dash(this.face.x * 100, this.face.y * 100));
    this.onHint('move');
  }

  /** A faceless, fully cloaked silhouette: the story keeps its identity hidden. */
  private drawSovereign() {
    const g = this.add.graphics({ x: 210, y: this.scale.height * 0.22 }).setDepth(2);
    g.fillStyle(0x7f1d1d, 0.18);
    g.fillCircle(0, 0, 120);
    g.fillStyle(0x07060a, 1);
    g.fillTriangle(-95, 80, 0, -70, 95, 80);
    g.fillEllipse(0, -55, 56, 66);
    g.fillTriangle(-24, -70, -40, -128, -8, -86);
    g.fillTriangle(24, -70, 40, -128, 8, -86);
    g.fillTriangle(-8, -82, 0, -118, 8, -82);
    g.lineStyle(2, 0x9f1239, 0.9);
    g.strokeTriangle(-95, 80, 0, -70, 95, 80);
    g.fillStyle(0xfb7185, 1);
    g.fillEllipse(-10, -54, 9, 4);
    g.fillEllipse(10, -54, 9, 4);
    this.tweens.add({ targets: g, y: g.y - 10, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private dash(dx: number, dy: number) {
    if (this.over || (this.dashLeft > 0 && !this.teaching)) return;
    const len = Math.hypot(dx, dy);
    this.dashDir = len > 12 ? { x: dx / len, y: dy / len } : { ...this.face };
    this.dashLeft = DASH_MS;
    audioFx.dash();
    if (this.teaching) {
      this.teaching = false;
      this.taught = true;
      this.onHint(null);
    }
  }

  private openStrike(radius: number, windup: number) {
    this.zone = { x: this.hero.x, y: this.hero.y, r: radius, left: windup, total: windup };
    audioFx.bossAlert();
  }

  private land() {
    const z = this.zone!;
    this.zone = null;
    audioFx.slamImpact();
    this.cameras.main.shake(180, 0.012);
    const final = z.r > 400;
    const hit = final || Math.hypot(this.hero.x - z.x, this.hero.y - z.y) < z.r;
    const burst = this.add.circle(z.x, z.y, Math.min(z.r, 420), 0xfb7185, 0.6).setDepth(4);
    this.tweens.add({ targets: burst, alpha: 0, duration: 320, onComplete: () => burst.destroy() });
    if (hit) {
      this.hp = final ? 0 : Math.max(8, this.hp - 22);
      this.onHp(this.hp);
      this.hero.setTint(0xf43f5e);
      this.time.delayedCall(140, () => this.hero.clearTint());
    }
    if (final) this.fall();
    else this.waitMs = 750;
  }

  private fall() {
    this.over = true;
    this.hero.anims.stop();
    this.tweens.add({ targets: this.hero, angle: 90, alpha: 0.6, duration: 500 });
    this.time.delayedCall(700, () => this.cameras.main.fadeOut(900, 0, 0, 0));
    this.time.delayedCall(1800, () => this.onDone());
  }

  update(_t: number, delta: number) {
    if (this.over) return;
    const dt = delta / 1000;
    // Everything holds still until the player performs the taught dash
    if (this.teaching) return;

    const speed = this.dashLeft > 0 ? DASH_SPEED : MOVE_SPEED;
    const dir = this.dashLeft > 0 ? this.dashDir : this.move;
    this.dashLeft = Math.max(0, this.dashLeft - delta);
    this.hero.x = Phaser.Math.Clamp(this.hero.x + dir.x * speed * dt, 30, 390);
    this.hero.y = Phaser.Math.Clamp(this.hero.y + dir.y * speed * dt, this.scale.height * 0.4, this.scale.height - 40);
    if (dir.x || dir.y) {
      this.face = { x: dir.x, y: dir.y };
      this.hero.setFlipX(dir.x < 0);
      this.hero.anims.play('intro_walk', true);
    } else {
      this.hero.anims.stop();
    }

    // The hero's attacks visibly bounce off: this fight cannot be won
    this.boltMs -= delta;
    if (this.boltMs <= 0) {
      this.boltMs = 700;
      const bolt = this.add.circle(this.hero.x, this.hero.y - 20, 5, 0x67e8f9).setDepth(7);
      this.tweens.add({
        targets: bolt,
        x: 210,
        y: this.scale.height * 0.24,
        duration: 320,
        onComplete: () => {
          bolt.destroy();
          const text = this.add
            .text(210 + Phaser.Math.Between(-40, 40), this.scale.height * 0.24, 'IMMUNE', {
              fontFamily: 'monospace',
              fontSize: '13px',
              color: '#94a3b8',
              fontStyle: 'bold',
            })
            .setOrigin(0.5)
            .setDepth(8);
          this.tweens.add({ targets: text, y: text.y - 30, alpha: 0, duration: 500, onComplete: () => text.destroy() });
        },
      });
    }

    this.fx.clear();
    if (this.zone) {
      const z = this.zone;
      z.left -= delta;
      const k = 1 - Math.max(0, z.left) / z.total;
      this.fx.fillStyle(0xe11d48, 0.18);
      this.fx.fillCircle(z.x, z.y, z.r);
      this.fx.fillStyle(0xe11d48, 0.35);
      this.fx.fillCircle(z.x, z.y, z.r * k);
      this.fx.lineStyle(3, 0xfb7185, 0.95);
      this.fx.strokeCircle(z.x, z.y, z.r);
      // First strike: freeze halfway through the wind-up and ask for the dash
      if (!this.taught && k >= 0.55) {
        this.teaching = true;
        this.onHint('dash');
        return;
      }
      if (z.left <= 0) this.land();
      return;
    }

    this.waitMs -= delta;
    if (this.waitMs > 0) return;
    this.onHint(null);
    this.strike += 1;
    if (this.strike === 0) this.openStrike(90, 1300);
    else if (this.strike <= STRIKES_MS.length) this.openStrike(90 + this.strike * 8, STRIKES_MS[this.strike - 1]);
    else this.openStrike(900, 1700);
  }
}

export function IntroBattle({ onDone }: { onDone: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const [hint, setHint] = useState<Hint>(null);
  const [hp, setHp] = useState(100);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const ratio = el.clientWidth > 0 ? el.clientHeight / el.clientWidth : 0;
    const scene = new IntroScene('intro');
    scene.onHint = setHint;
    scene.onHp = setHp;
    scene.onDone = () => doneRef.current();
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: el,
      width: 420,
      height: Math.round(Math.min(960, Math.max(740, 420 * ratio))),
      backgroundColor: '#0A0C10',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: [scene],
    });
    audioFx.startBattleMusic();
    return () => {
      audioFx.stopBattleMusic();
      game.destroy(true);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 bg-[#06070A] flex items-center justify-center sm:p-4">
      <div className="relative w-full h-full sm:h-[min(94vh,840px)] sm:max-w-[460px] overflow-hidden">
        <div ref={mountRef} className="w-full h-full touch-none" />
        <div className="pointer-events-none absolute top-0 inset-x-0 p-3 pt-safe flex items-center gap-3">
          <div className="flex-1 gauge-track h-3 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-[#9F1239] to-[#FB7185] transition-all" style={{ width: `${hp}%` }} />
          </div>
          <button
            type="button"
            onClick={() => doneRef.current()}
            className="pointer-events-auto min-h-[40px] px-3 text-[11px] font-tactical font-extrabold uppercase tracking-[0.14em] text-slate-300 cursor-pointer"
          >
            Skip
          </button>
        </div>
        {hint && (
          <div className="pointer-events-none absolute bottom-20 inset-x-0 flex justify-center px-6">
            <div className="cut-panel px-4 py-2.5 border-sky-400/70 text-sm text-center text-[#F4EDE2]">
              {hint === 'move' ? (
                'Drag to move'
              ) : (
                <>
                  <span className="font-bold text-sky-300">Double-tap</span> outside the red circle to dash
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
