import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LANG,
  TRANSLATIONS,
  t,
  tPlural,
  localizeServerMessage,
  localizeLogText,
  localizeEventLabel,
} from '../public/i18n.js';

test('default language is English and every English key has a Ukrainian translation', () => {
  assert.equal(DEFAULT_LANG, 'en');
  const enKeys = Object.keys(TRANSLATIONS.en);
  const missingInUk = enKeys.filter((k) => TRANSLATIONS.uk[k] === undefined);
  assert.deepEqual(missingInUk, []);
});

test('Ukrainian plural forms render properly for wins and penalty cards', () => {
  assert.equal(tPlural('en', 'wins', 1), '1 win');
  assert.equal(tPlural('en', 'wins', 3), '3 wins');

  assert.equal(tPlural('uk', 'wins', 1), '1 перемога');
  assert.equal(tPlural('uk', 'wins', 2), '2 перемоги');
  assert.equal(tPlural('uk', 'wins', 5), '5 перемог');

  assert.equal(tPlural('uk', 'turnMustDrawPenalty', 2, { n: 2 }), 'Візьміть 2 штрафні карти');
  assert.equal(tPlural('uk', 'turnMustDrawPenalty', 6, { n: 6 }), 'Візьміть 6 штрафних карт');
});

test('server errors, event callouts, and logs localize cleanly to Ukrainian', () => {
  assert.equal(
    localizeServerMessage('uk', 'Room "ABCDE" not found.'),
    'Кімнату «ABCDE» не знайдено.'
  );
  assert.equal(
    localizeServerMessage('uk', 'It is not your turn.'),
    'Зараз не ваш хід.'
  );
  assert.equal(
    localizeServerMessage('en', 'It is not your turn.'),
    'It is not your turn.'
  );

  assert.equal(localizeEventLabel('uk', { label: 'SKIP Alice!' }), 'ПРОПУСК Alice!');
  assert.equal(localizeEventLabel('uk', { label: 'REVERSE!' }), 'РОЗВОРОТ!');
  assert.equal(localizeEventLabel('uk', { label: '+4 STACK!' }), 'СТЕК +4!');
  assert.equal(localizeEventLabel('uk', { label: 'BLUE!' }), 'СИНІЙ!');

  assert.equal(
    localizeLogText('uk', 'Alice played Blue Reverse.'),
    'Alice зіграв(ла) Синій Розворот.'
  );
  assert.equal(
    t('uk', 'copiedToast', { label: 'Код кімнати' }),
    'Код кімнати скопійовано!'
  );
});
