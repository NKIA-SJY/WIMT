export default function Background() {
  return (
    <>
      <style>{`
        .bg { position: fixed; inset: 0; z-index: -1; background: var(--c-surface) url('/bg/bg-winter-desktop.webp') center bottom / cover no-repeat; }
        @media (max-width: 767px) { .bg { background-image: url('/bg/bg-winter-mobile.webp'); } }
      `}</style>
      <div className="bg" aria-hidden="true" />
    </>
  )
}
