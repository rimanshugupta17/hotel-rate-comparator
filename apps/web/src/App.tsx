import { useState } from 'react';

type Hotel = { hotelId: string; name: string; price: number; supplier: 'Supplier A' | 'Supplier B' };
const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
const today = new Date();
const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const plusDays = (date: Date, days: number) => { const next = new Date(date); next.setDate(next.getDate() + days); return localDate(next); };
const defaultCheckIn = plusDays(today, 7);

export default function App() {
  const [city, setCity] = useState('Lisbon');
  const [checkIn, setCheckIn] = useState(defaultCheckIn);
  const [checkOut, setCheckOut] = useState(plusDays(today, 10));
  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [controller, setController] = useState<AbortController | null>(null);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true); setError(''); setHotel(null);
    const requestController = new AbortController();
    setController(requestController);
    try {
      const response = await fetch(`${apiUrl}/api/search-hotels`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ city, checkIn, checkOut }), signal: requestController.signal });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'We couldn’t find a rate. Please try again.');
      setHotel(body as Hotel);
    } catch (cause) {
      if (!(cause instanceof Error && cause.name === 'AbortError')) setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.');
    } finally { setLoading(false); setController(null); }
  }

  return <main className="page-shell">
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <header className="topbar"><a className="brand" href="#top" aria-label="Staywise home"><span className="brand-mark">s</span> staywise</a><nav><a href="#how">How it works</a><a href="#why">Why Staywise</a></nav><a className="top-link" href="#search">Plan a stay <span>↗</span></a></header>
    <section className="hero" id="top">
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> THE GOOD PART STARTS HERE</div><h1>Go somewhere<br/>that feels <em>like you.</em></h1><p className="intro">A little more finding, a little less tab-hopping. Compare trusted hotel rates and get on with the daydreaming.</p><div className="hero-points"><span><i>✓</i> One simple search</span><span><i>✓</i> The best available rate</span></div></div>
      <div className="hero-art" aria-label="Illustration of a quiet coastal hotel stay"><div className="sun-glow"/><div className="art-label"><span className="sparkle">✳</span><div><strong>A slower kind of morning</strong><small>Somewhere by the water</small></div></div><div className="hotel-illustration"><div className="hotel-sky"><div className="cloud cloud-a"/><div className="cloud cloud-b"/><div className="sun"/><div className="hill hill-back"/><div className="hill hill-front"/></div><div className="building"><div className="roof"/><div className="facade"><div className="window w1"/><div className="window w2"/><div className="window w3"/><div className="window w4"/><div className="door"/></div><div className="balcony"><span/><span/><span/><span/></div></div><div className="plant plant-one">✦</div><div className="plant plant-two">✦</div><div className="art-chip"><span>✧</span> GOOD DAYS, CHECKED IN</div></div></div>
    </section>
    <section className="search-wrap" id="search"><div className="search-heading"><div><div className="section-kicker">YOUR NEXT LITTLE ESCAPE</div><h2>Find your somewhere.</h2></div><p>Good stays, better rates.<br/>Let’s see what’s out there.</p></div>
      <form className="search-card" onSubmit={search}><label className="field city-field"><span className="field-icon">⌖</span><span className="field-copy"><small>WHERE TO?</small><input aria-label="City" value={city} onChange={event => setCity(event.target.value)} placeholder="Choose a city" required/></span></label><label className="field"><span className="field-icon date-icon">↗</span><span className="field-copy"><small>CHECK IN</small><input aria-label="Check-in date" type="date" min={localDate(today)} value={checkIn} onChange={event => setCheckIn(event.target.value)} required/></span></label><label className="field"><span className="field-icon date-icon">↙</span><span className="field-copy"><small>CHECK OUT</small><input aria-label="Check-out date" type="date" min={checkIn} value={checkOut} onChange={event => setCheckOut(event.target.value)} required/></span></label><button className="search-button" type={loading ? 'button' : 'submit'} onClick={() => { if (loading) controller?.abort(); }}>{loading ? <>Cancel search <span>×</span></> : <>Find my stay <span>↗</span></>}</button></form>
      <div className="search-foot"><span><i>✳</i> Comparing rates from two trusted partners</span><span>NO FEE TO SEARCH <b>·</b> JUST GOOD FINDS</span></div>
      {loading && <div className="result-card loading-card" role="status"><span className="result-icon shimmer">✧</span><div><strong>Finding your best rate</strong><p>Checking a couple of lovely places to stay…</p></div><div className="loading-line"/></div>}
      {error && <div className="result-card error-card" role="alert"><span className="result-icon">!</span><div><strong>We hit a small snag</strong><p>{error}</p></div></div>}
      {hotel && <article className="result-card hotel-result"><span className="result-icon">✧</span><div className="hotel-info"><span className="result-kicker">YOUR BEST AVAILABLE RATE</span><h3>{hotel.name}</h3><p>{city} <span>·</span> {hotel.supplier}</p></div><div className="price"><strong>${hotel.price}</strong><span>per night</span></div></article>}
    </section>
    <section className="why-section" id="why"><div className="why-intro"><span className="section-kicker">THE EASY WAY OUT</span><h2>More getaway.<br/><em>Less guesswork.</em></h2></div><div className="benefit"><span className="benefit-icon">⌕</span><h3>One search, two good options</h3><p>We check multiple suppliers in the background so you can spend less time comparing tabs.</p></div><div className="benefit"><span className="benefit-icon">♡</span><h3>Always looking for the better rate</h3><p>Rates are compared side by side, with the best available price brought right to you.</p></div></section>
    <footer id="how"><a className="brand footer-brand" href="#top"><span className="brand-mark">s</span> staywise</a><span>Find a place. Feel a little further away.</span><a href="#search">Start planning <span>↗</span></a></footer>
  </main>;
}
