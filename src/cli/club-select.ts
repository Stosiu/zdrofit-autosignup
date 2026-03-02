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
import { quit } from './quit-listener.js';
import type { Club } from '~/core/types.js';

const BACK_VALUE = Symbol('back');
export type ClubSelectResult = number | typeof BACK_VALUE;
export { BACK_VALUE };

interface ClubSelectConfig {
  message: string;
  clubs: Club[];
  favoriteClubIds: number[];
  onToggleFavorite: (clubId: number) => Promise<void>;
  pageSize?: number;
  theme?: object;
}

type NormalizedChoice = {
  value: ClubSelectResult;
  clubId: number;
  name: string;
  disabled: false;
};

function isSelectable(item: NormalizedChoice | Separator): item is NormalizedChoice {
  return !Separator.isSeparator(item);
}

const selectTheme = {
  icon: { cursor: figures.pointer },
  style: {
    searchTerm: (text: string) => styleText('cyan', text),
    keysHelpTip: (keys: [string, string][]) =>
      keys
        .map(([key, action]) => `${styleText('bold', key)} ${styleText('dim', action)}`)
        .join(styleText('dim', ' \u2022 ')),
  },
};

function buildItems(clubs: Club[], favoriteIds: number[], searchTerm: string): (NormalizedChoice | Separator)[] {
  const sorted = [...clubs].sort((a, b) => {
    const aFav = favoriteIds.includes(a.Id);
    const bFav = favoriteIds.includes(b.Id);
    if (aFav !== bFav) return aFav ? -1 : 1;
    return 0;
  });

  let filtered = sorted;
  if (searchTerm) {
    const lower = searchTerm.toLowerCase();
    filtered = sorted.filter((c) => c.FullName.toLowerCase().includes(lower));
  }

  return filtered.map((c) => {
    const star = favoriteIds.includes(c.Id) ? '⭐ ' : '   ';
    return {
      value: c.Id as ClubSelectResult,
      clubId: c.Id,
      name: `${star}${c.FullName}`,
      disabled: false as const,
    };
  });
}

export const clubSelect = createPrompt<ClubSelectResult, ClubSelectConfig>((config, done) => {
  const { pageSize = 10 } = config;
  const theme = makeTheme(selectTheme, config.theme);

  const [favoriteIds, setFavoriteIds] = useState(config.favoriteClubIds);
  const [searchTerm, setSearchTerm] = useState('');
  const [status, setStatus] = useState<'idle' | 'done'>('idle');
  const prefix = usePrefix({ status, theme });

  const items = useMemo<(NormalizedChoice | Separator)[]>(() => {
    return buildItems(config.clubs, favoriteIds, searchTerm);
  }, [config.clubs, favoriteIds, searchTerm]);

  const bounds = useMemo(() => {
    const first = items.findIndex(isSelectable);
    let last = -1;
    for (let i = items.length - 1; i >= 0; i--) {
      if (isSelectable(items[i]!)) { last = i; break; }
    }
    return { first, last };
  }, [items]);

  const [active = bounds.first, setActive] = useState<number | undefined>();
  const selectedChoice = items[active] && isSelectable(items[active]!) ? items[active] : undefined;

  useKeypress(async (_key, rl) => {
    if (isEnterKey(_key)) {
      if (selectedChoice) {
        setStatus('done');
        done(selectedChoice.value);
      }
      return;
    }

    if (_key.name === 'escape') {
      if (searchTerm) {
        setSearchTerm('');
        rl.clearLine(0);
        setActive(undefined);
      } else {
        quit();
      }
      return;
    }

    if (_key.name === 'backspace' && !searchTerm) {
      setStatus('done');
      done(BACK_VALUE);
      return;
    }

    if (_key.name === 'f' && selectedChoice && typeof selectedChoice.clubId === 'number') {
      rl.clearLine(0);
      const clubId = selectedChoice.clubId;
      await config.onToggleFavorite(clubId);
      const newFavs = favoriteIds.includes(clubId)
        ? favoriteIds.filter((id) => id !== clubId)
        : [...favoriteIds, clubId];
      setFavoriteIds(newFavs);
      // Find the new index after re-sort so cursor stays on the same club
      const newItems = buildItems(config.clubs, newFavs, searchTerm);
      const newIdx = newItems.findIndex((i) => isSelectable(i) && i.clubId === clubId);
      if (newIdx >= 0) setActive(newIdx);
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
      return;
    }

    if (_key.name === 'backspace') {
      setSearchTerm(rl.line);
      setActive(undefined);
      return;
    }

    setSearchTerm(rl.line);
    setActive(undefined);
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
    pageSize,
    loop: false,
  });

  const searchStr = searchTerm
    ? `${styleText('dim', '/ filter:')} ${theme.style.searchTerm(searchTerm)}`
    : styleText('dim', '/ type to filter');
  const header = [prefix, theme.style.message(config.message, status), searchStr]
    .filter(Boolean)
    .join('  ');

  const helpLine = theme.style.keysHelpTip([
    ['\u2191\u2193', 'navigate'],
    ['\u23CE', 'select'],
    ['f', 'favorite'],
    ['esc', searchTerm ? 'clear' : 'quit'],
  ]);

  const body = [page, ' ', helpLine].filter(Boolean).join('\n').trimEnd();
  return [header, body];
});
