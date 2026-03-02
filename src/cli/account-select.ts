import {
  createPrompt,
  useState,
  useKeypress,
  usePrefix,
  usePagination,
  useMemo,
  isDownKey,
  isEnterKey,
  isUpKey,
  Separator,
  makeTheme,
} from '@inquirer/core';
import { styleText } from 'node:util';
import figures from '@inquirer/figures';
import { deleteAccount, type SavedAccount } from './accounts.js';
import { quit } from './quit-listener.js';

export type AccountChoice = string | 'new';

interface AccountSelectConfig {
  message: string;
  accounts: SavedAccount[];
  theme?: object;
}

type NormalizedChoice = {
  value: AccountChoice;
  name: string;
  email?: string;
};

function isSelectable(item: NormalizedChoice | Separator): item is NormalizedChoice {
  return !Separator.isSeparator(item);
}

const selectTheme = {
  icon: { cursor: figures.pointer },
  style: {
    keysHelpTip: (keys: [string, string][]) =>
      keys
        .map(([key, action]) => `${styleText('bold', key)} ${styleText('dim', action)}`)
        .join(styleText('dim', ' \u2022 ')),
  },
};

function buildItems(accounts: SavedAccount[]): (NormalizedChoice | Separator)[] {
  const choices: (NormalizedChoice | Separator)[] = accounts.map((a) => ({
    value: a.email,
    name: `\uD83D\uDC64 ${a.name} (${a.email})`,
    email: a.email,
  }));
  choices.push(new Separator());
  choices.push({ value: 'new', name: '\u2795 Log in with a different account' });
  return choices;
}

export const accountSelect = createPrompt<AccountChoice, AccountSelectConfig>((config, done) => {
  const theme = makeTheme(selectTheme, config.theme);
  const [accounts, setAccounts] = useState(config.accounts);
  const [status, setStatus] = useState<'idle' | 'done' | 'deleting'>('idle');
  const prefix = usePrefix({ status: status === 'deleting' ? 'idle' : status, theme });

  const items = useMemo(() => buildItems(accounts), [accounts]);

  const bounds = useMemo(() => {
    const first = items.findIndex(isSelectable);
    let last = -1;
    for (let i = items.length - 1; i >= 0; i--) {
      if (isSelectable(items[i]!)) { last = i; break; }
    }
    return { first, last };
  }, [items]);

  const [active = bounds.first, setActive] = useState<number | undefined>();
  const selectedChoice = isSelectable(items[active]!) ? items[active] : undefined;

  useKeypress(async (_key, rl) => {
    if (status === 'deleting') return;

    if (isEnterKey(_key)) {
      if (selectedChoice) {
        setStatus('done');
        done(selectedChoice.value);
      }
      return;
    }

    if (_key.name === 'q') {
      quit();
    }

    if (_key.name === 'd' && selectedChoice?.email) {
      setStatus('deleting');
      await deleteAccount(selectedChoice.email);
      const updated = accounts.filter((a) => a.email !== selectedChoice.email);
      setAccounts(updated);
      if (updated.length === 0) {
        setStatus('done');
        done('new');
        return;
      }
      const newActive = Math.min(active, updated.length - 1);
      setActive(newActive >= 0 ? newActive : 0);
      setStatus('idle');
      return;
    }

    if (isUpKey(_key) || isDownKey(_key)) {
      rl.clearLine(0);
      if ((isUpKey(_key) && active !== bounds.first) || (isDownKey(_key) && active !== bounds.last)) {
        const offset = isUpKey(_key) ? -1 : 1;
        let next = active;
        do {
          next = (next + offset + items.length) % items.length;
        } while (!isSelectable(items[next]!));
        setActive(next);
      }
    }
  });

  if (status === 'done' && selectedChoice) {
    return [prefix, theme.style.message(config.message, status), theme.style.answer(selectedChoice.name)]
      .filter(Boolean)
      .join(' ')
      .trimEnd();
  }

  const page = usePagination({
    items,
    active,
    renderItem({ item, isActive }) {
      if (Separator.isSeparator(item)) {
        return ` ${item.separator}`;
      }
      const color = isActive ? theme.style.highlight : (x: string) => x;
      const cursor = isActive ? theme.icon.cursor : ' ';
      return color(`${cursor} ${item.name}`);
    },
    pageSize: 10,
    loop: false,
  });

  const helpLine = theme.style.keysHelpTip([
    ['\u2191\u2193', 'navigate'],
    ['\u23CE', 'select'],
    ['d', 'delete'],
    ['q', 'quit'],
  ]);

  const header = [prefix, theme.style.message(config.message, status)].filter(Boolean).join(' ').trimEnd();
  const body = [page, ' ', helpLine].filter(Boolean).join('\n').trimEnd();
  return [header, body];
});
