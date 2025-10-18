import './Loader.css'

export default function Loader() {
  return (
    <div className="loader">
      <div className="loader__spinner" aria-hidden="true" />
      <p className="loader__text">Loading your RiceBook experience…</p>
    </div>
  )
}
