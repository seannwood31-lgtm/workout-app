import { useState } from 'react';
import { BirthFields, birthText } from './BirthFields';
import { ageOn, birthOf, MIN_AGE } from './onboarding';
import { useStore } from './store';
import { Button, P } from './ui';
import { Problem } from './useAction';

/** Whether this person is 18 or older: undefined until we know their birth date. */
export const useAdult = (): boolean | undefined => {
  const { s, today } = useStore();
  return s.about?.birth ? ageOn(s.about.birth, today) >= 18 : undefined;
};
/** Asks for a birth date and saves it with the private answers. */
export function AskBirth({ why }: { why: string }) {
  const { today, update } = useStore();
  const [born, setBorn] = useState(birthText());
  const [error, setError] = useState('');
  return (
    <>
      <P>{why} Only you can see your birth date.</P>
      <BirthFields value={born} onChange={setBorn} />
      <Problem text={error} />
      <Button label="Continue" onPress={() => {
        const key = birthOf(born.m, born.d, born.y, today);
        if (!key) return setError('Check the date, for example 4 / 27 / 2003.');
        if (ageOn(key, today) < MIN_AGE) return setError(`S&J Fitness is for people ${MIN_AGE} and up. Check the date.`);
        // done keeps someone who never saw the setup questions out of them.
        update((o) => ({ ...o, about: { ...o.about, birth: key, done: o.about?.done ?? today } }));
      }} />
    </>
  );
}
