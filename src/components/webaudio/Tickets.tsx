import data from './access.json';

/*
  Who may hear what. Every answer in here was given by the product's own code when it was asked:
  a ticket and for how long, or a refusal in the app's words.
*/

const STORIES = [['free', 'Free'], ['early', 'Early access'], ['pro', 'PRO only'], ['draft', 'Not published']] as const;
const PEOPLE = [['guest', 'Not signed in'], ['free', 'Free listener'], ['pro', 'PRO listener'], ['ending', 'PRO, 6 minutes before it ends'], ['owner', 'The publisher of the story'], ['publisher', 'Another publisher']] as const;
const USES = [['itself', 'For its own story'], ['after 14 minutes', 'After 14 minutes'], ['after 15 minutes', 'After 15 minutes'], ['another story', 'For another story'], ['one letter changed', 'With one letter changed']] as const;
interface Answer { status: number; minutes?: number }
const answers = data.answers as Record<string, Answer>, uses = data.uses as Record<string, number>;

export function Tickets() {
  return (
    <>
      <table className="wa-who">
        <caption className="sr-only">Who gets a ticket for which story, and for how long</caption>
        <thead><tr><td />{STORIES.map(([k, name]) => <th key={k} scope="col">{name}</th>)}</tr></thead>
        <tbody>
          {PEOPLE.map(([who, name]) => (
            <tr key={who}>
              <th scope="row">{name}</th>
              {STORIES.map(([k]) => { const a = answers[`${who} ${k}`]; return <td key={k}>{a.status === 200 ? <b>{a.minutes} min</b> : <span>{a.status === 401 ? 'Sign in first' : a.status === 404 ? 'Not there' : 'For PRO'}</span>}</td>; })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="wa-tries">
        <h3>The same ticket, tried at the audio server</h3>
        <ul>{USES.map(([k, name]) => <li key={k}><span>{name}</span><b data-ok={uses[k] === 206 || undefined}>{uses[k] === 206 ? 'Plays' : 'Refused'}</b></li>)}</ul>
      </div>
    </>
  );
}
