import { ChevronDown, MessageCircleQuestion } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useId, useState } from 'react';

/** 延伸追問提示：預設收合，冷場時展開給聽眾用。 */
export function FollowUpDrawer({ prompts, dark = false }: { prompts: string[]; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (prompts.length === 0) return null;

  return (
    <div className={`rounded-2xl ${dark ? 'bg-white/10' : 'bg-paper'}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center gap-2 px-3.5 text-left text-base font-medium"
      >
        <MessageCircleQuestion className="size-4 shrink-0" aria-hidden="true" />
        <span className="flex-1">{open ? '聽眾可以這樣追問' : '看追問提示'}</span>
        <ChevronDown
          className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {prompts.map((p) => (
              <li key={p} className="px-3.5 pb-3 text-base leading-relaxed">
                <span aria-hidden="true">💬 </span>
                {p}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
