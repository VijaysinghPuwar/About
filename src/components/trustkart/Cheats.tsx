/*
  What TrustKart answers to orders its own pages would never send. The words in
  quotation marks are its own. The store ran on my computer and was asked three
  times, with the same answers each time; portfolio-reference/trustkart-page says
  how to ask it again.
*/
const CHEATS = [
  { trick: 'Send one order 20 times at once', does: 'One order', result: 'All 20 get the same order back, and it is paid for once.' },
  { trick: 'Change the price to $1', does: 'Refused', result: '“Prices or availability changed. Please review your order again.”' },
  { trick: 'Place 10 orders at once with money for 3', does: '3 go through', result: 'The other 7 are told “You need $27,996.00 more virtual funds for this purchase.”' },
  { trick: 'Cancel one order 10 times at once', does: 'Refunded once', result: 'The wallet is back to $100,000, and not a cent more.' },
  { trick: 'Open somebody else’s order', does: 'Not shown', result: '“Purchase not found.” It does not say that there is one.' },
];

export const Cheats = () => (
  <div role="table" aria-label="Five ways to cheat the store and what it did with each" className="mt-8">
    <div role="row" className="hidden grid-cols-[minmax(0,40%)_minmax(0,1fr)] gap-x-[3vw] pb-2 text-[15px] text-muted-foreground wide:grid">
      <span role="columnheader">The trick</span><span role="columnheader">What the store did</span>
    </div>
    {CHEATS.map(c => (
      <div role="row" key={c.trick} className="grid grid-cols-[minmax(0,1fr)] gap-x-[3vw] gap-y-1.5 border-t border-border-strong py-5 wide:grid-cols-[minmax(0,40%)_minmax(0,1fr)]">
        <span role="cell" className="text-[18px] font-semibold leading-[1.4]">{c.trick}</span>
        <span role="cell" className="max-w-[60ch] text-[17px] leading-[1.5]"><b className="font-semibold">{c.does}.</b> {c.result}</span>
      </div>
    ))}
  </div>
);
