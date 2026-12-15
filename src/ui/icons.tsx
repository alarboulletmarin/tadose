// Icônes d'interface maison (DESIGN.md §6) : trait 1,5–2 px, currentColor, extrémités arrondies.
type P = { size?: number };
const svg = (size: number, vb: number, children: React.ReactNode) => (
  <svg width={size} height={size} viewBox={`0 0 ${vb} ${vb}`} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export const ChevronLeft = ({ size = 14 }: P) => svg(size, 14, <path d="M9 2 4 7l5 5" strokeWidth="1.8" />);
export const ChevronRight = ({ size = 14 }: P) => svg(size, 14, <path d="m5 2 5 5-5 5" strokeWidth="1.8" />);
export const ChevronSmall = ({ size = 11 }: P) => (
  <svg width={(size * 7) / 11} height={size} viewBox="0 0 7 11" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="m1.5 1.5 4 4-4 4" />
  </svg>
);
export const Sliders = ({ size = 18 }: P) =>
  svg(size, 18, <g strokeWidth="1.6"><path d="M2 5h8M14 5h2M2 13h2M8 13h8" /><circle cx="12" cy="5" r="2" /><circle cx="6" cy="13" r="2" /></g>);
export const Bars = ({ size = 18 }: P) => svg(size, 18, <path d="M3.5 15V10M9 15V3.5M14.5 15V7" strokeWidth="2" />);
export const Plus = ({ size = 22 }: P) => svg(size, 22, <path d="M11 3v16M3 11h16" strokeWidth="2.6" />);
export const Close = ({ size = 12 }: P) => svg(size, 12, <path d="m2 2 8 8M10 2l-8 8" strokeWidth="1.8" />);
export const Pencil = ({ size = 16 }: P) => svg(size, 16, <path d="M10.5 2.5l3 3L5 14H2v-3z" strokeWidth="1.6" />);
export const Trash = ({ size = 16 }: P) =>
  svg(size, 16, <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.6 6.5v4.5M9.4 6.5v4.5" strokeWidth="1.5" />);
export const Moon = ({ size = 18 }: P) => svg(size, 16, <path d="M10.5 2.2A6 6 0 1 0 13.8 9.8 4.8 4.8 0 0 1 10.5 2.2Z" strokeWidth="1.5" />);
export const Info = ({ size = 14 }: P) =>
  svg(size, 14, <g><circle cx="7" cy="7" r="6" strokeWidth="1.3" /><path d="M7 6.3v3.6M7 4.2v.1" strokeWidth="1.5" /></g>);
export const ExternalArrow = ({ size = 12 }: P) => svg(size, 12, <path d="M4 2h6v6M10 2 2.5 9.5" strokeWidth="1.6" />);
export const Clock = ({ size = 14 }: P) =>
  svg(size, 14, <g strokeWidth="1.4"><circle cx="7" cy="7" r="6" /><path d="M7 3.6V7l2.2 1.4" /></g>);
// Remplacent les anciens caractères de tendance, de coche et de flèche (planche « icônes maison », famille trait, 2026-12-10)
export const TrendUp = ({ size = 14 }: P) => svg(size, 14, <path d="M7 11.5V2.8M3.2 6.4 7 2.6l3.8 3.8" strokeWidth="1.6" />);
export const TrendDown = ({ size = 14 }: P) => svg(size, 14, <path d="M7 2.5v8.7M3.2 7.6 7 11.4l3.8-3.8" strokeWidth="1.6" />);
export const Peak = ({ size = 14 }: P) => svg(size, 14, <path d="M2 10.5C3.6 5.2 5.2 3.2 7 3.2s3.4 2 5 7.3" strokeWidth="1.6" />);
export const Rest = ({ size = 14 }: P) => svg(size, 14, <g strokeWidth="1.6"><path d="M2.2 5.4h9.6" opacity=".45" /><path d="M2.2 8.6h9.6" /></g>);
export const Check = ({ size = 14 }: P) => svg(size, 14, <path d="m2.6 7.4 3 3 5.8-6.6" strokeWidth="1.6" />);
export const CursorDown = ({ size = 14 }: P) => svg(size, 14, <path d="M3.4 4.6 7 8.6l3.6-4" strokeWidth="1.6" />);
export const ArrowRight = ({ size = 14 }: P) => svg(size, 14, <path d="M2.4 7h9M8.2 3.6 11.6 7l-3.4 3.4" strokeWidth="1.6" />);
export const Share = ({ size = 18 }: P) =>
  svg(size, 18, <g strokeWidth="1.6"><path d="M9 11.5V2.5M5.6 5.6 9 2.2l3.4 3.4" /><path d="M6 8H4.5v7.5h9V8H12" /></g>);
