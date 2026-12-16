import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { getImageAsset } from '../systems/contentLoader';
import { audioFx } from '../systems/audioFx';
import { ResilientImage } from './ResilientImage';
import { GameIcon } from './GameIcons';
import type { ComicTextBox, ManhwaBubbleStyle, StorySequence } from '../types/game';

interface ComicStoryPlayerProps {
  story: StorySequence;
  initialName?: string;
  replayMode?: boolean;
  onComplete: (playerName: string) => void;
}

/**
 * Resolves a speaker's portrait imageId automatically if not explicitly provided
 * so the player always recognizes who is speaking at a glance.
 */
function resolveSpeakerPortrait(box: ComicTextBox, resolvedSpeaker?: string): string | null {
  if (box.speakerImageId) return box.speakerImageId;
  if (!resolvedSpeaker) return null;
  const lower = resolvedSpeaker.toLowerCase();
  if (lower.includes('isabella')) return 'char_isabella_brooks';
  if (lower.includes('elena')) return 'char_elena_voss';
  if (lower.includes('walker') || lower.includes('kael') || lower.includes('you')) {
    return 'hero_hub_portrait';
  }
  return null;
}

function resolveBubbleStyle(box: ComicTextBox): ManhwaBubbleStyle {
  if (box.style) return box.style;
  if (box.tone === 'aura') return 'aura';
  if (box.tone === 'dialogue') return 'speech';
  return 'caption';
}

/**
 * Generates an SVG radial sunburst polygon for intense Manhwa inner-monologue burst bubbles.
 */
function RadiantBurstBackdrop() {
  const spikes = 44;
  const cx = 160;
  const cy = 62;
  const rxOuter = 156;
  const ryOuter = 59;
  const rxInner = 128;
  const ryInner = 42;
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (i * Math.PI) / spikes;
    const isOuter = i % 2 === 0;
    const jitter = isOuter ? ((i * 17) % 7) - 3 : 0;
    const rx = (isOuter ? rxOuter + jitter : rxInner);
    const ry = (isOuter ? ryOuter + jitter * 0.4 : ryInner);
    pts.push(`${(cx + Math.cos(angle) * rx).toFixed(1)},${(cy + Math.sin(angle) * ry).toFixed(1)}`);
  }

  return (
    <svg
      viewBox="0 0 320 124"
      preserveAspectRatio="none"
      className="absolute -inset-x-5 -inset-y-4 w-[calc(100%+2.5rem)] h-[calc(100%+2rem)] pointer-events-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
      aria-hidden="true"
    >
      <polygon points={pts.join(' ')} fill="#08090D" />
      <ellipse cx="160" cy="62" rx="124" ry="40" fill="#FAF8F4" />
    </svg>
  );
}

export function ComicStoryPlayer({
  story,
  initialName = '',
  replayMode = false,
  onComplete,
}: ComicStoryPlayerProps) {
  const [panelIndex, setPanelIndex] = useState(0);
  const [nameInput, setNameInput] = useState(initialName || '');
  const [showNameModal, setShowNameModal] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);

  const currentPanel = story.panels[panelIndex];
  const isFirstPanel = panelIndex === 0;
  const isLastPanel = panelIndex >= story.panels.length - 1;

  const topBoxes = currentPanel.boxes.filter(
    (b) => b.anchor === 'top' || b.anchor === 'top-left' || b.anchor === 'top-right'
  );
  const bottomBoxes = currentPanel.boxes.filter(
    (b) => b.anchor === 'bottom' || b.anchor === 'bottom-left' || b.anchor === 'bottom-right'
  );

  const finishWithoutPrompt = () => {
    onComplete(initialName.trim() || 'Kael');
  };

  const goPreviousPanel = () => {
    if (isFirstPanel) return;
    audioFx.uiClick();
    setShowNameModal(false);
    setPanelIndex((prev) => Math.max(0, prev - 1));
  };

  const advancePanel = () => {
    if (uiHidden) {
      audioFx.uiClick();
      setUiHidden(false);
      return;
    }
    audioFx.uiClick();
    if (currentPanel.requiresNameInput && !replayMode) {
      setShowNameModal(true);
      return;
    }
    if (!isLastPanel) {
      setPanelIndex((prev) => prev + 1);
    } else {
      finishWithoutPrompt();
    }
  };

  const handleSkip = () => {
    audioFx.uiClick();
    if (replayMode || initialName.trim().length > 0) {
      finishWithoutPrompt();
      return;
    }
    const needsPrompt = story.panels.some((p) => p.requiresNameInput);
    if (needsPrompt) {
      setPanelIndex(story.panels.length - 1);
      setShowNameModal(true);
    } else {
      finishWithoutPrompt();
    }
  };

  const handleConfirmName = (e: FormEvent) => {
    e.preventDefault();
    audioFx.levelUp();
    const finalName = nameInput.trim() || 'Kael';
    onComplete(finalName);
  };

  const imageUrl = getImageAsset(currentPanel.imageId);
  const resolvedName = nameInput.trim() || initialName.trim() || 'Kael';

  const getAlignmentClass = (box: ComicTextBox) => {
    if (box.align === 'left' || box.anchor === 'top-left' || box.anchor === 'bottom-left') {
      return 'self-start';
    }
    if (box.align === 'right' || box.anchor === 'top-right' || box.anchor === 'bottom-right') {
      return 'self-end';
    }
    return 'self-center';
  };

  const renderManhwaBubble = (box: ComicTextBox, idx: number) => {
    const style = resolveBubbleStyle(box);
    const resolvedSpeaker = box.speaker?.replace(/<PlayerName>/g, resolvedName);
    const resolvedText = box.text.replace(/<PlayerName>/g, resolvedName);
    const portraitId = resolveSpeakerPortrait(box, resolvedSpeaker);
    const alignClass = getAlignmentClass(box);

    // 1. DRAMATIC FLOATING MANHWA CAPTION (Heavy black-ink stroked display text over art)
    if (style === 'caption') {
      return (
        <motion.div
          key={box.id}
          initial={{ opacity: 0, y: 8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: idx * 0.14, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className={`w-full max-w-[94%] ${alignClass} text-center px-2 py-1`}
        >
          <p className="manhwa-caption-ink text-[22px] sm:text-[25px] leading-[1.12]">
            {resolvedText}
          </p>
        </motion.div>
      );
    }

    // 2. RADIANT SUNBURST INNER REALIZATION BUBBLE (Sharp black-ink burst halo)
    if (style === 'burst') {
      return (
        <motion.div
          key={box.id}
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: idx * 0.14, duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className={`relative max-w-[82%] ${alignClass} my-2 px-6 py-4 text-center`}
        >
          <RadiantBurstBackdrop />
          <div className="relative z-10 space-y-0.5">
            {resolvedSpeaker && (
              <div className="text-[10px] font-tactical font-extrabold uppercase tracking-[0.14em] text-[#8B1E2E]">
                {resolvedSpeaker}
              </div>
            )}
            <p className="font-tactical italic font-extrabold uppercase text-[17px] sm:text-[19px] leading-[1.12] tracking-[0.02em] text-[#0B0C10]">
              {resolvedText}
            </p>
          </div>
        </motion.div>
      );
    }

    // 3. ANGULAR JAGGED ACTION THOUGHT BUBBLE (Sharp polygonal ink frame + thought dots)
    if (style === 'thought') {
      const isRight = alignClass === 'self-end';
      return (
        <motion.div
          key={box.id}
          initial={{ opacity: 0, x: isRight ? 10 : -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: idx * 0.14, duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className={`relative max-w-[84%] ${alignClass} pb-3`}
        >
          <div
            className="relative bg-[#FAF8F4] text-[#0B0C10] px-4 py-2.5 shadow-[0_8px_20px_rgba(0,0,0,0.65)]"
            style={{
              clipPath: 'polygon(2% 8%, 99% 0%, 96% 92%, 82% 96%, 4% 100%, 0% 42%)',
              border: '2px solid #090A0F',
            }}
          >
            {resolvedSpeaker && (
              <div className="flex items-center gap-1.5 mb-0.5">
                {portraitId && (
                  <div className="w-5 h-5 rounded-full overflow-hidden border border-[#090A0F] shrink-0">
                    <ResilientImage
                      src={getImageAsset(portraitId)}
                      alt={resolvedSpeaker}
                      className="w-full h-full object-cover object-top"
                      fallbackLabel={resolvedSpeaker}
                    />
                  </div>
                )}
                <span className="text-[11px] font-tactical font-extrabold uppercase tracking-[0.12em] text-[#475569]">
                  {resolvedSpeaker} · Thought
                </span>
              </div>
            )}
            <p className="font-tactical italic font-extrabold uppercase text-[16px] sm:text-[17px] leading-[1.15] tracking-[0.02em] text-[#090A0F]">
              {resolvedText}
            </p>
          </div>
          {/* Trailing Manhwa thought circles */}
          <div
            className={`absolute bottom-0 ${isRight ? 'right-7' : 'left-7'} flex items-center gap-1.5`}
            aria-hidden="true"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#FAF8F4] border-2 border-[#090A0F] shadow" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#FAF8F4] border-[1.5px] border-[#090A0F] translate-y-1 shadow" />
          </div>
        </motion.div>
      );
    }

    // 4. AURA / SERVICE TAG RESONANCE OVERLAY (Warm obsidian + burnished gold/ice scanline strip)
    if (style === 'aura') {
      return (
        <motion.div
          key={box.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.14, duration: 0.24 }}
          className={`w-full max-w-[94%] ${alignClass} aura-scanlines px-3.5 py-2.5 bg-[#090C14]/90 border border-[#D9A441]/60 shadow-[0_10px_28px_rgba(0,0,0,0.75)]`}
          style={{
            clipPath:
              'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 font-tactical font-bold uppercase tracking-[0.18em] text-[11px] text-[#F3CA6E]">
              <GameIcon name="resonance" className="w-3.5 h-3.5 text-[#F3CA6E]" />
              <span>{resolvedSpeaker || 'SERVICE TAG · AURA'}</span>
            </span>
            <span className="font-mono text-[9px] tracking-[0.18em] text-[#67E8F9]/85 uppercase">
              RESONANCE
            </span>
          </div>
          <p className="font-mono text-[12px] sm:text-[13px] leading-snug text-[#F5F2EB] tracking-tight">
            {resolvedText}
          </p>
        </motion.div>
      );
    }

    // 5. BROADCAST / INTEL TRANSMISSION
    if (style === 'broadcast') {
      return (
        <motion.div
          key={box.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.14, duration: 0.24 }}
          className={`w-full max-w-[92%] ${alignClass} px-3.5 py-2.5 bg-[#0D1017]/92 border border-[#EFECE6]/25 shadow-xl`}
          style={{
            clipPath: 'polygon(8px 0, 100% 0, 100% 100%, 0 100%, 0 8px)',
          }}
        >
          {resolvedSpeaker && (
            <div className="font-tactical font-bold uppercase tracking-[0.16em] text-[11px] text-[#F3CA6E] mb-0.5">
              {resolvedSpeaker}
            </div>
          )}
          <p className="text-[13px] leading-snug text-[#EFECE6] font-medium">{resolvedText}</p>
        </motion.div>
      );
    }

    // 6. CLASSIC CLEAN MANHWA OVAL SPEECH BUBBLE WITH SPEAKER PORTRAIT + TAIL
    const isRight = alignClass === 'self-end';
    const isElena = resolvedSpeaker?.toLowerCase().includes('elena');
    const isIsabella = resolvedSpeaker?.toLowerCase().includes('isabella');
    const accentTagColor = isElena
      ? 'bg-[#1D1322] text-[#F3CA6E] border-[#D9A441]/70'
      : isIsabella
      ? 'bg-[#2A1016] text-[#FECDD3] border-[#F43F5E]/70'
      : 'bg-[#111520] text-[#F3CA6E] border-[#D9A441]/60';

    return (
      <motion.div
        key={box.id}
        initial={{ opacity: 0, y: 8, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: idx * 0.14, duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className={`relative max-w-[90%] ${alignClass} pt-3.5 pb-2`}
      >
        {/* Speaker Identity Medallion + Nameplate anchored on bubble crown */}
        {resolvedSpeaker && (
          <div
            className={`absolute top-0 ${isRight ? 'right-4' : 'left-4'} z-20 flex items-center gap-1.5 pr-2.5 pl-1 py-0.5 border shadow-md ${accentTagColor}`}
            style={{
              clipPath: 'polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)',
            }}
          >
            {portraitId && (
              <div className="w-5 h-5 rounded-full overflow-hidden border border-white/30 shrink-0 bg-[#08090D]">
                <ResilientImage
                  src={getImageAsset(portraitId)}
                  alt={resolvedSpeaker}
                  className="w-full h-full object-cover object-top"
                  fallbackLabel={resolvedSpeaker}
                />
              </div>
            )}
            <span className="font-tactical font-bold uppercase tracking-[0.1em] text-[11px] leading-none whitespace-nowrap">
              {resolvedSpeaker}
            </span>
          </div>
        )}

        {/* Crisp Manhwa Speech Oval with Black Ink Stroke */}
        <div className="relative bg-[#FAF8F4] text-[#0B0C10] px-4 pt-3.5 pb-3 rounded-[26px] border-[2.5px] border-[#090A0F] shadow-[0_10px_24px_rgba(0,0,0,0.68)]">
          <p className="font-tactical italic font-bold uppercase text-[16px] sm:text-[17px] leading-[1.18] tracking-[0.015em] text-[#0B0C10] text-center">
            {resolvedText}
          </p>
          {/* Speech Bubble Ink Tail */}
          <svg
            viewBox="0 0 22 16"
            className={`absolute -bottom-[13px] ${
              isRight ? 'right-8 -scale-x-100' : 'left-8'
            } w-5 h-4 pointer-events-none`}
            aria-hidden="true"
          >
            <path d="M2 0 L18 0 L5 15 Z" fill="#FAF8F4" />
            <path
              d="M2 0 L5 15 L18 0"
              fill="none"
              stroke="#090A0F"
              strokeWidth="2.5"
              strokeLinejoin="miter"
            />
          </svg>
        </div>
      </motion.div>
    );
  };

  const renderPanelSfx = () => {
    if (!currentPanel.sfx || uiHidden) return null;
    const { text, tone = 'fire', position = 'top-right', rotateDeg = -8 } = currentPanel.sfx;
    const posClass =
      position === 'mid-left'
        ? 'top-[42%] left-3'
        : position === 'mid-right'
        ? 'top-[42%] right-3'
        : position === 'bottom-left'
        ? 'bottom-[26%] left-3'
        : 'top-[22%] right-3';
    const toneClass =
      tone === 'ice'
        ? 'manhwa-sfx-ice'
        : tone === 'crimson'
        ? 'manhwa-sfx-crimson'
        : 'manhwa-sfx-fire';

    return (
      <motion.div
        key={`${currentPanel.id}_sfx`}
        initial={{ opacity: 0, scale: 1.35, rotate: rotateDeg - 4 }}
        animate={{ opacity: 1, scale: 1, rotate: rotateDeg }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`pointer-events-none absolute z-15 ${posClass} select-none`}
      >
        <span className={`${toneClass} text-[28px] sm:text-[34px] leading-none`}>{text}</span>
      </motion.div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#06070A] flex items-center justify-center p-0 sm:p-5">
      <div className="relative w-full h-full sm:h-[min(94vh,840px)] sm:max-w-[460px] overflow-hidden bg-[#0A0B10] border border-[#D9A441]/25 shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col">
        {/* Sleek Manhwa Reader Top Bar */}
        {!uiHidden && (
          <div className="relative z-20 flex items-center justify-between gap-2 px-4 py-2.5 bg-[#090A0F]/94 backdrop-blur-md border-b border-[#D9A441]/22 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-tactical font-bold uppercase tracking-[0.16em] text-[#D9A441]">
                <span>
                  Cut {panelIndex + 1} / {story.panels.length}
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="text-[#EFECE6]/70 truncate">{story.title}</span>
              </div>
              <div className="text-sm font-display font-bold text-[#F7F3EA] truncate tracking-wide">
                {currentPanel.chapterTag}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Hide story text"
                title="View clean artwork"
                onClick={(e) => {
                  e.stopPropagation();
                  audioFx.uiClick();
                  setUiHidden(true);
                }}
                className="cut-btn-dark min-w-[40px] min-h-[40px] px-2.5 flex items-center justify-center text-[#EFECE6]/85 cursor-pointer"
              >
                <GameIcon name="eye_off" className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSkip();
                }}
                className="cut-btn-dark min-h-[40px] px-3 py-1.5 font-tactical font-bold uppercase tracking-[0.12em] text-xs text-[#F3CA6E] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Skip</span>
                <GameIcon name="skip" className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Interactive Full-Bleed Manhwa Stage */}
        <div
          onClick={advancePanel}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              advancePanel();
            }
          }}
          className="relative flex-1 w-full cursor-pointer select-none overflow-hidden flex flex-col justify-between p-3.5"
        >
          {/* Full-bleed Artwork with Subtle Cinematic Zoom */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPanel.id}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 z-0"
            >
              <ResilientImage
                src={imageUrl}
                alt={currentPanel.chapterTag}
                className="w-full h-full object-cover object-center"
                fallbackLabel={currentPanel.chapterTag}
              />
              {!uiHidden && (
                <>
                  <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/62 via-black/22 to-transparent pointer-events-none" />
                  <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/78 via-black/32 to-transparent pointer-events-none" />
                </>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Optional Impact SFX Stamp */}
          {renderPanelSfx()}

          {/* Restore Text Button when Clean Art Mode is active */}
          {uiHidden && (
            <div className="relative z-20 flex justify-end">
              <button
                type="button"
                aria-label="Show story text"
                onClick={(e) => {
                  e.stopPropagation();
                  audioFx.uiClick();
                  setUiHidden(false);
                }}
                className="cut-btn-dark min-h-[40px] px-3 py-1.5 font-tactical font-bold uppercase tracking-[0.12em] text-xs text-[#F3CA6E] flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
              >
                <GameIcon name="eye" className="w-4 h-4" />
                <span>Show Text</span>
              </button>
            </div>
          )}

          {/* Top Manhwa Speech / Caption Layer */}
          {!uiHidden && (
            <div className="relative z-10 flex flex-col gap-3 w-full">
              {topBoxes.map((box, idx) => renderManhwaBubble(box, idx))}
            </div>
          )}

          {/* Bottom Manhwa Speech / Caption Layer + Clean Navigation */}
          {!uiHidden && (
            <div className="relative z-10 flex flex-col gap-3 mt-auto w-full">
              {bottomBoxes.map((box, idx) => renderManhwaBubble(box, idx + topBoxes.length))}

              {!showNameModal && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    {!isFirstPanel && (
                      <button
                        type="button"
                        aria-label="Previous panel"
                        onClick={(e) => {
                          e.stopPropagation();
                          goPreviousPanel();
                        }}
                        className="cut-btn-dark min-h-[40px] px-3 py-1.5 font-tactical font-bold uppercase tracking-[0.12em] text-xs text-[#EFECE6] flex items-center gap-1 cursor-pointer"
                      >
                        <GameIcon name="chevron_left" className="w-3.5 h-3.5 text-[#D9A441]" />
                        <span>Back</span>
                      </button>
                    )}

                    <div className="flex items-center gap-1.5">
                      {story.panels.map((p, idx) => (
                        <span
                          key={p.id}
                          className={`h-1.5 transition-all ${
                            idx === panelIndex
                              ? 'w-6 bg-[#F3CA6E]'
                              : 'w-2 bg-white/30'
                          }`}
                          style={{
                            clipPath: 'polygon(2px 0, 100% 0, calc(100% - 2px) 100%, 0 100%)',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="cut-btn-gold min-h-[40px] px-4 py-1.5 font-tactical font-extrabold uppercase tracking-[0.14em] text-xs flex items-center gap-1">
                    <span>
                      {currentPanel.requiresNameInput && !replayMode
                        ? 'Enlist'
                        : isLastPanel
                        ? 'Continue'
                        : 'Next'}
                    </span>
                    <GameIcon name="chevron_right" className="w-3.5 h-3.5" />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Operative Sign-In Overlay */}
        <AnimatePresence>
          {showNameModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 bg-black/82 backdrop-blur-md flex items-end sm:items-center justify-center p-4"
            >
              <form
                onSubmit={handleConfirmName}
                className="cut-panel w-full p-5 space-y-4"
              >
                <div className="space-y-1">
                  <div className="font-tactical font-bold uppercase tracking-[0.18em] text-xs text-[#D9A441]">
                    HELION PMC · Enlistment Record
                  </div>
                  <h2 className="text-xl font-bold text-[#F7F3EA] font-display tracking-wide">
                    Sign Your Callsign
                  </h2>
                  <p className="text-sm text-[#C7C2B8] leading-relaxed">
                    Confirm your first name to bind Adam Walker&apos;s Service Tag to your record.
                  </p>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="subject-name"
                    className="block font-tactical font-bold uppercase tracking-[0.14em] text-xs text-[#A8A298]"
                  >
                    Operative Name
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="subject-name"
                      type="text"
                      maxLength={16}
                      autoFocus
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="First name (e.g. Kael)"
                      className="flex-1 min-h-[46px] px-3.5 py-2.5 bg-[#08090D] border border-[#D9A441]/30 focus:border-[#F3CA6E] focus:outline-none text-base font-medium text-[#F7F3EA] placeholder:text-slate-500"
                    />
                    <span className="px-3.5 py-3 bg-[#08090D] border border-white/12 font-display text-sm font-semibold text-[#D9A441]">
                      Walker
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="cut-btn-gold w-full min-h-[48px] px-4 py-3 font-tactical font-extrabold uppercase tracking-[0.18em] text-sm cursor-pointer"
                >
                  Deploy to First Breach
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
