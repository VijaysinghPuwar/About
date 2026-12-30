/*
  What R2Dock does with a name it does not trust. Every answer is its own: version
  0.5.3 was given these names, and portfolio-reference/r2dock-page says how to ask
  it again.
*/
const NAMES = [
  { name: '../../.ssh/authorized_keys', wants: 'To climb out of your folder and add a key that opens your computer.', does: 'Refused', result: 'The name contains “..” and cannot be saved safely.' },
  { name: '/etc/passwd', wants: 'To start at the top of your disk, where the system keeps its users.', does: 'Kept inside', result: 'Saved in your folder, as etc/passwd.' },
  { name: 'invoiceexe.pdf', wants: 'To pass for a PDF. A hidden character turns the end of the name round.', does: 'Shown as it is', result: 'Saved as invoicefdp.exe, a program.' },
  { name: 'CON.txt', wants: 'To use a name that Windows keeps for itself.', does: 'Renamed', result: 'Saved as _CON.txt on Windows.' },
];

export const Names = () => (
  <div role="table" aria-label="Four file names and what R2Dock does with each" className="mt-8">
    <div role="row" className="hidden grid-cols-[minmax(0,27%)_minmax(0,1fr)_minmax(0,1fr)] gap-x-[3vw] pb-2 text-[15px] text-muted-foreground wide:grid">
      <span role="columnheader">The name in the bucket</span><span role="columnheader">What it wants</span><span role="columnheader">What R2Dock does</span>
    </div>
    {NAMES.map(n => (
      <div role="row" key={n.name} className="grid grid-cols-[minmax(0,1fr)] gap-x-[3vw] gap-y-1.5 border-t border-border-strong py-5 wide:grid-cols-[minmax(0,27%)_minmax(0,1fr)_minmax(0,1fr)]">
        <code role="cell" className="text-[16px] font-semibold [overflow-wrap:anywhere]">{n.name}</code>
        <span role="cell" className="max-w-[46ch] text-[17px] leading-[1.5] text-muted-foreground">{n.wants}</span>
        <span role="cell" className="max-w-[46ch] text-[17px] leading-[1.5]"><b className="font-semibold">{n.does}.</b> {n.result}</span>
      </div>
    ))}
  </div>
);
