import { useEffect, useRef, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { getImageAsset } from '../systems/contentLoader';
import { getThread, hasUnread } from '../systems/phone';
import { answerPhoneMessage } from '../systems/saveSystem';
import { audioFx } from '../systems/audioFx';
import { PlayerSaveData } from '../types/game';
import { ResilientImage } from './ResilientImage';

const CONTACTS = [
  { id: 'isabella_brooks', name: 'Isabella Brooks', imageId: 'char_isabella_brooks' },
  { id: 'elena_voss', name: 'Elena Voss', imageId: 'char_elena_voss' },
];

interface Props {
  save: PlayerSaveData;
  onSaveChange: (next: PlayerSaveData) => void;
}

export function PhoneScreen({ save, onSaveChange }: Props) {
  const [open, setOpen] = useState(false);
  const [charId, setCharId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const contacts = CONTACTS.filter((c) => save.squadBonds[c.id]?.unlocked);
  const unread = contacts.filter((c) => hasUnread(save, c.id)).length;
  const contact = contacts.find((c) => c.id === charId);
  const thread = contact ? getThread(save, contact.id) : [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [charId, save.phoneReplies]);

  if (contacts.length === 0) return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          audioFx.uiClick();
          setOpen(true);
        }}
        aria-label={unread ? `Messages, ${unread} unread` : 'Messages'}
        className="fixed right-3 bottom-[84px] z-30 w-12 h-12 rounded-full flex items-center justify-center bg-[#151923] border border-[#D9A441]/70 shadow-lg shadow-black/60 text-[#F3CA6E] cursor-pointer"
      >
        <MessageSquare className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-2 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] leading-[18px]">
            {unread}
          </span>
        )}
      </button>
    );
  }

  const bubble = 'max-w-[82%] px-3 py-2 rounded-2xl text-[13px] leading-snug';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex justify-center">
      <div className="w-full max-w-[460px] h-full flex flex-col bg-[#0B0D12] border-x border-white/10">
        <div className="flex items-center justify-between gap-2 p-3 border-b border-white/10">
          <button
            type="button"
            onClick={() => (contact ? setCharId(null) : setOpen(false))}
            className="min-h-[40px] px-2 text-xs font-bold text-[#F3CA6E] cursor-pointer"
          >
            {contact ? '‹ Back' : '✕ Close'}
          </button>
          <span className="text-sm font-bold text-white">{contact ? contact.name : 'Messages'}</span>
          <span className="text-[11px] font-mono text-slate-400 min-w-[48px] text-right">
            {contact ? `Bond ${save.squadBonds[contact.id].bondLevel}` : ''}
          </span>
        </div>

        {!contact ? (
          <div className="flex-1 overflow-y-auto">
            {contacts.map((c) => {
              const history = getThread(save, c.id);
              const last = history[history.length - 1];
              const picked = last ? save.phoneReplies?.[last.id] : undefined;
              const preview = !last
                ? 'No messages yet.'
                : picked === undefined
                ? last.messages[last.messages.length - 1]
                : last.replies[picked]?.answer;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    audioFx.uiClick();
                    setCharId(c.id);
                  }}
                  className="w-full flex items-center gap-3 p-3 border-b border-white/5 text-left cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 relative">
                    <ResilientImage src={getImageAsset(c.imageId)} alt={c.name} className="w-full h-full object-cover object-top" fallbackLabel={c.name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-white">{c.name}</div>
                    <div className="text-xs text-slate-400 truncate">{preview}</div>
                  </div>
                  {hasUnread(save, c.id) && <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {thread.length === 0 && <p className="text-xs text-slate-500 text-center">No messages yet.</p>}
            {thread.map((conv) => {
              const picked = save.phoneReplies?.[conv.id];
              return (
                <div key={conv.id} className="space-y-2">
                  {conv.messages.map((m) => (
                    <div key={m} className={`${bubble} bg-[#1B202B] text-slate-100`}>{m}</div>
                  ))}
                  {conv.photoId && (
                    <div className="w-44 h-60 rounded-2xl overflow-hidden relative border border-white/10">
                      <ResilientImage src={getImageAsset(conv.photoId)} alt={`Photo from ${contact.name}`} className="w-full h-full object-cover object-top" fallbackLabel={contact.name} />
                    </div>
                  )}
                  {picked === undefined ? (
                    <div className="flex flex-col items-end gap-1.5 pt-2">
                      {conv.replies.map((r, i) => (
                        <button
                          key={r.text}
                          type="button"
                          onClick={() => {
                            audioFx.uiClick();
                            onSaveChange(answerPhoneMessage(save, conv.id, conv.charId, i, r.bond));
                          }}
                          className={`${bubble} min-h-[44px] text-left border border-[#D9A441]/60 text-[#FDE68A] cursor-pointer hover:bg-[#D9A441]/15`}
                        >
                          {r.text}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      <div className={`${bubble} ml-auto bg-[#D9A441] text-black`}>{conv.replies[picked]?.text}</div>
                      <div className={`${bubble} bg-[#1B202B] text-slate-100`}>{conv.replies[picked]?.answer}</div>
                      <div className="text-center text-[10px] font-mono text-emerald-400">+{conv.replies[picked]?.bond} Bond XP</div>
                    </>
                  )}
                </div>
              );
            })}
            <div ref={endRef} />
          </div>
        )}
      </div>
    </div>
  );
}
