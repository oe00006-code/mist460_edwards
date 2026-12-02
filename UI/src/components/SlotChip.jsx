// One 15-minute slot. state: open | held | blocked | taken
export default function SlotChip({ label, state, title, busy, onClick }) {
  const disabled = !onClick || busy
  return (
    <button
      type="button"
      className="chip"
      data-state={state}
      data-busy={busy || undefined}
      aria-pressed={state === 'held'}
      aria-label={`${label}: ${title}`}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  )
}
