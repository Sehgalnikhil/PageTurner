import { PiMagnifyingGlassBold, PiPlusBold, PiXBold, PiEnvelopeSimpleBold } from 'react-icons/pi';

const CommunityDiscoveryHeader = ({
  searchQuery = '',
  onSearchChange,
  onOpenCreateParlour,
  onOpenLetters,
  activeReadersCount,
}) => (
  <header className="library-masthead library-community-header">
    <div>
      <h1>Reading community</h1>
      <p>Join a reading room or share a reflection.</p>
      {activeReadersCount != null && <small>{activeReadersCount} online across PageTurner</small>}
    </div>
    <div className="library-community-tools">
      <label className="library-community-search">
        <PiMagnifyingGlassBold aria-hidden="true" />
        <input type="search" aria-label="Search the community" value={searchQuery}
          placeholder="Search rooms and posts" onChange={(e) => onSearchChange(e.target.value)} />
        {searchQuery && (
          <button type="button" aria-label="Clear search" onClick={() => onSearchChange('')}><PiXBold /></button>
        )}
      </label>
      <button type="button" onClick={onOpenCreateParlour}><PiPlusBold /> New reading room</button>
      <button type="button" onClick={onOpenLetters}><PiEnvelopeSimpleBold /> Mailbox</button>
    </div>
  </header>
);

export default CommunityDiscoveryHeader;
