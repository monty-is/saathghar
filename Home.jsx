import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLoad } from '../lib.jsx';
import { AreaMap, AreaSelect, ListingCard } from '../ui.jsx';
export default function Home() {
  const nav = useNavigate(); const [area, setArea] = useState('Baner');
  const { data } = useLoad('/listings');
  return (<>
    <section className="hero">
      <div>
        <h1>Find people you can share a home with</h1>
        <p className="lead">Search rooms around the part of Pune you want to live in, and compare daily habits before you ever visit.</p>
        <form className="searchbar" onSubmit={(e) => { e.preventDefault(); nav(`/rooms${area ? `?near=${encodeURIComponent(area)}` : ''}`); }}>
          <label htmlFor="home-area">I want to live near</label>
          <div className="row"><AreaSelect id="home-area" any="Anywhere in Pune" value={area} onChange={(e) => setArea(e.target.value)} /><button className="btn">Find a place</button></div>
        </form>
        <div className="journey"><div><h2>Have a room to fill?</h2><p>Post it with your household’s habits, then invite people who fit.</p></div><Link className="btn sun" to="/post">Post your room</Link></div>
      </div>
      <AreaMap value={area} onPick={setArea} />
    </section>
    <section><div className="row between"><h2>Recently posted</h2><Link to="/rooms">See all rooms</Link></div>
      <div className="list">{data?.slice(0, 3).map((l) => <ListingCard key={l.id} l={l} />)}{data?.length === 0 && <p className="muted">No rooms yet. Be the first to post one.</p>}</div></section>
    <section className="promise"><h2>Private by default</h2><ul>
      <li><b>No government ID.</b> We never ask for Aadhaar, PAN or similar documents.</li>
      <li><b>No exact addresses.</b> Listings show a locality only.</li>
      <li><b>No unchecked badges.</b> Nobody here is identity-verified, so nobody is labelled that way.</li>
      <li><b>You choose who can message.</b> Chat opens only after a request is accepted.</li></ul></section>
  </>);
}
