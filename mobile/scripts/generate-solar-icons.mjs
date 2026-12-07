#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const set = JSON.parse(readFileSync(require.resolve('@iconify-json/solar/icons.json'), 'utf8'));
const info = JSON.parse(readFileSync(require.resolve('@iconify-json/solar/info.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(require.resolve('@iconify-json/solar/package.json'), 'utf8'));

const DUO = 'bold-duotone';
const BOLD = 'bold';
const LINE = 'linear';
const SOLAR_STROKE = '1.5';

// [export, solar name, style, default size, default stroke width (linear only)]
const ICONS = [
  ['IconHome', 'home-2', DUO],
  ['IconHomeFill', 'home-2', BOLD],
  ['IconHomeLine', 'home-2', LINE],
  ['IconReceipt', 'bill-list', DUO],
  ['IconReceiptFill', 'bill-list', BOLD],
  ['IconReceiptLine', 'bill-list', LINE],
  ['IconFlame', 'fire', DUO],
  ['IconFlameFill', 'fire', BOLD],
  ['IconFlameLine', 'fire', LINE],
  ['IconChart', 'chart-2', DUO, 20],
  ['IconChartFill', 'chart-2', BOLD],
  ['IconChartLine', 'chart-2', LINE],
  ['IconGrid', 'widget', LINE],
  ['IconGridFill', 'widget', BOLD],

  ['IconUtensils', 'chef-hat', DUO, 20],
  ['IconCafe', 'cup-hot', DUO],
  ['IconBus', 'bus', DUO, 20],
  ['IconBag', 'bag-4', DUO],
  ['IconTv', 'clapperboard-play', DUO],
  ['IconFilm', 'ticket', DUO],
  ['IconHealth', 'heart', DUO],
  ['IconBook', 'book-2', DUO],
  ['IconPhone', 'smartphone', DUO],
  ['IconScissors', 'scissors', DUO, 20],
  ['IconPlane', 'plane', DUO, 20],
  ['IconWallet', 'wallet', DUO],
  ['IconCard', 'card', DUO, 20],
  ['IconRepeat', 'repeat', DUO],
  ['IconTag', 'tag', DUO],

  ['IconPiggy', 'piggy-bank', DUO],
  ['IconCoinsFill', 'coins', BOLD],
  ['IconBank', 'bank', DUO],
  ['IconLock', 'lock-keyhole-minimalistic', DUO],
  ['IconUmbrella', 'umbrella', DUO],
  ['IconGlobe', 'global', DUO],
  ['IconDiamond', 'diamond', DUO],
  ['IconThunder', 'bolt', DUO],
  ['IconCertificate', 'diploma-verified', DUO],
  ['IconGraduation', 'square-academic-cap', DUO],
  ['IconPresentation', 'presentation-graph', DUO],
  ['IconPersons', 'users-group-rounded', DUO],
  ['IconStar', 'star', DUO],

  ['IconAward', 'medal-ribbon-star', DUO],
  ['IconTrophy', 'cup-star', DUO],
  ['IconTarget', 'target', DUO],
  ['IconPartyPopper', 'confetti', DUO],
  ['IconClock', 'clock-circle', DUO],
  ['IconDownload', 'download-minimalistic', DUO],
  ['IconWarning', 'danger-triangle', DUO],
  ['IconBellDuotone', 'bell', DUO],
  ['IconFlag', 'flag', DUO],
  ['IconBulb', 'lightbulb', DUO],
  ['IconDocument', 'document-text', DUO],
  ['IconCompass', 'compass', DUO],
  ['IconColumn', 'columns-2', DUO],

  ['IconPersonFill', 'user', BOLD],
  ['IconCircleCheckFill', 'check-circle', BOLD],
  ['IconCircleCloseFill', 'close-circle', BOLD],
  ['IconInfoFill', 'info-circle', BOLD],
  ['IconWarningFill', 'danger-triangle', BOLD],
  ['IconCaretDown', 'alt-arrow-down', BOLD],

  ['IconBell', 'bell', LINE],
  ['IconSearch', 'magnifer', LINE],
  ['IconFilter', 'filter', LINE],
  ['IconCalendar', 'calendar', LINE],
  ['IconTune', 'tuning-2', LINE],
  ['IconSettings', 'settings', LINE],
  ['IconPencil', 'pen', LINE],
  ['IconMore', 'menu-dots', LINE],
  ['IconShare', 'share', LINE],
  ['IconTrash', 'trash-bin-minimalistic', LINE],
  ['IconPerson', 'user', LINE],
  ['IconList', 'list', LINE],
  ['IconQuestion', 'question-circle', LINE],
  ['IconExternal', 'arrow-right-up', LINE],
  ['IconPlus', 'add', LINE, 24, 2],
  ['IconClose', 'close', LINE],
  ['IconCheck', 'check', LINE, 24, 2],
  ['IconCheckThick', 'check', LINE, 24, 2.5],
  ['IconChevronRight', 'alt-arrow-right', LINE],
  ['IconChevronDown', 'alt-arrow-down', LINE],
  ['IconChevronDownSmall', 'alt-arrow-down', LINE],
  ['IconChevronLeft', 'alt-arrow-left', LINE],
  ['IconArrowDown', 'arrow-down', LINE],
  ['IconArrowLeft', 'arrow-left', LINE],
];

const TAGS = { path: 'Path', g: 'G', circle: 'Circle', rect: 'Rect', ellipse: 'Ellipse' };
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

function body(name) {
  const key = set.icons[name] ? name : set.aliases?.[name]?.parent;
  const icon = set.icons[key];
  if (!icon) throw new Error(`solar:${name} 없음`);
  return icon.body;
}

function toJsx(name, line) {
  const used = new Set();
  const out = [];
  let depth = 3;
  const re = /<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z-]+="[^"]*")*)\s*(\/?)>/g;
  const src = body(name);
  let m;
  let consumed = 0;
  while ((m = re.exec(src))) {
    if (src.slice(consumed, m.index).trim()) throw new Error(`solar:${name} 해석 불가`);
    consumed = re.lastIndex;
    const [, closing, tag, rawAttrs, selfClosing] = m;
    const cmp = TAGS[tag];
    if (!cmp) throw new Error(`solar:${name} 미지원 태그 <${tag}>`);
    used.add(cmp);
    if (closing) {
      depth -= 1;
      out.push(`${'  '.repeat(depth)}</${cmp}>`);
      continue;
    }
    const attrs = [...rawAttrs.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)]
      .map(([, k, v]) => {
        if (v === 'currentColor') return `${camel(k)}={color}`;
        if (line && k === 'stroke-width' && v === SOLAR_STROKE) return 'strokeWidth={strokeWidth}';
        return `${camel(k)}="${v}"`;
      })
      .join(' ');
    out.push(`${'  '.repeat(depth)}<${cmp} ${attrs}${selfClosing ? ' /' : ''}>`);
    if (!selfClosing) depth += 1;
  }
  if (src.slice(consumed).trim()) throw new Error(`solar:${name} 해석 불가`);
  return { jsx: out.join('\n'), used };
}

const imports = new Set();
const seen = new Set();
const blocks = ICONS.map(([exportName, base, style, size = 24, stroke = SOLAR_STROKE]) => {
  if (seen.has(exportName)) throw new Error(`${exportName} 중복`);
  seen.add(exportName);
  const line = style === LINE;
  const { jsx, used } = toJsx(`${base}-${style}`, line);
  const props = line ? `size = ${size}, color = DEFAULT, strokeWidth = ${stroke}` : `size = ${size}, color = DEFAULT`;
  used.forEach((u) => imports.add(u));
  return `export function ${exportName}({ ${props} }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 ${set.width ?? info.height} ${set.height ?? info.height}">
${jsx}
    </Svg>
  );
}`;
});

const header = `// 자동 생성 파일 — scripts/generate-solar-icons.mjs 로만 고친다.
// ${info.name} (${info.author.name}), ${info.license.title}, @iconify-json/solar ${pkg.version}
import Svg, { ${[...imports].sort().join(', ')} } from 'react-native-svg';

export type IconProps = { size?: number; color?: string; strokeWidth?: number };

const DEFAULT = '#171719';
`;

writeFileSync(resolve(root, 'src/shared/ui/solar-icons.tsx'), `${header}\n${blocks.join('\n\n')}\n`);
console.log(`${ICONS.length}개 생성 (solar ${pkg.version})`);
