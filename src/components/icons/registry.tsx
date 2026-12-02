import {
  Accessibility, Archive, ArrowLeft, ArrowRight, Atom, Award, Baby, Backpack, BookOpen, BookOpenCheck, Bookmark, Bell,
  Building2, Bus, Calculator, CalendarClock, CalendarDays, Camera, ChartColumn, ChartPie, Check, ChevronRight, CircleAlert,
  ClipboardCheck, ClipboardList, Clock, Contact, Download, Dumbbell, Eye, EyeOff, ExternalLink, FileCheck, FileText, Files,
  Film, Flag, FlaskConical, FolderOpen, Globe, GraduationCap, HandHeart, Hash, Heart, HeartPulse, House, Images, Info,
  KeyRound, Landmark, Languages, LayoutDashboard, LayoutGrid, Leaf, Library, Lightbulb, Link, Lock, LogIn, LogOut, Mail, Map,
  MapPin, Medal, Megaphone, Menu, Moon, MousePointerClick, MessageCircle, Monitor, Music, Newspaper, NotebookPen, Palette, PartyPopper, Paperclip,
  Pencil, PencilRuler, Phone, Plus, Printer, Puzzle, Receipt, Rss, Scale, School, Search, Send, Settings, Share2, ShieldCheck,
  Smartphone, Sparkles, Star, Stethoscope, Sun, Tag, ThumbsUp, ToggleRight, Trash2, TreePine, Trophy, UserRound,
  UserRoundCheck, Users, UsersRound, Utensils, Video, Wallet, Wifi, X,
  type LucideIcon,
} from "lucide-react";

/**
 * Curated icon library for the platform (Lucide, ISC licence: clean 24px outline icons).
 * Modules, menus and section headings refer to icons by these stable keys, so a school's
 * saved choice keeps working even if we later swap the underlying icon set.
 * Browse them at /admin/icons. Brand logos (Lucide has none) live in brand-icons.tsx.
 */
type Entry = { label: string; group: IconGroup; icon: LucideIcon };

export const ICON_GROUPS = {
  page: "หน้าเว็บ / เมนู",
  news: "ข่าวสาร / ประกาศ",
  academic: "วิชาการ / การเรียน",
  activity: "กิจกรรม / รางวัล",
  people: "บุคลากร / นักเรียน",
  docs: "เอกสาร / ITA / การเงิน",
  contact: "ติดต่อ / สถานที่",
  life: "ชีวิตในโรงเรียน",
  ui: "เครื่องมือระบบ",
} as const;
export type IconGroup = keyof typeof ICON_GROUPS;

export const ICONS = {
  // หน้าเว็บ / เมนู
  home: { label: "หน้าแรก", group: "page", icon: House },
  school: { label: "โรงเรียน", group: "page", icon: School },
  building: { label: "อาคาร", group: "page", icon: Building2 },
  landmark: { label: "หน่วยงาน", group: "page", icon: Landmark },
  flag: { label: "ธง / วิสัยทัศน์", group: "page", icon: Flag },
  about: { label: "เกี่ยวกับ", group: "page", icon: Info },
  grid: { label: "รวมเมนู", group: "page", icon: LayoutGrid },
  // ข่าวสาร
  news: { label: "ข่าว", group: "news", icon: Newspaper },
  announcement: { label: "ประกาศ", group: "news", icon: Megaphone },
  bell: { label: "แจ้งเตือน", group: "news", icon: Bell },
  rss: { label: "อัปเดต", group: "news", icon: Rss },
  calendar: { label: "ปฏิทิน", group: "news", icon: CalendarDays },
  schedule: { label: "กำหนดการ", group: "news", icon: CalendarClock },
  clock: { label: "เวลา", group: "news", icon: Clock },
  // วิชาการ
  book: { label: "หนังสือ", group: "academic", icon: BookOpen },
  curriculum: { label: "หลักสูตร", group: "academic", icon: BookOpenCheck },
  graduation: { label: "การศึกษา / จบการศึกษา", group: "academic", icon: GraduationCap },
  library: { label: "ห้องสมุด", group: "academic", icon: Library },
  homework: { label: "งาน / การบ้าน", group: "academic", icon: NotebookPen },
  design: { label: "ศิลปะ / ออกแบบ", group: "academic", icon: PencilRuler },
  math: { label: "คณิตศาสตร์", group: "academic", icon: Calculator },
  science: { label: "วิทยาศาสตร์", group: "academic", icon: FlaskConical },
  physics: { label: "ฟิสิกส์ / STEM", group: "academic", icon: Atom },
  globe: { label: "สังคม / โลก", group: "academic", icon: Globe },
  language: { label: "ภาษา", group: "academic", icon: Languages },
  art: { label: "ศิลปะ", group: "academic", icon: Palette },
  music: { label: "ดนตรี", group: "academic", icon: Music },
  sport: { label: "พลศึกษา", group: "academic", icon: Dumbbell },
  idea: { label: "นวัตกรรม", group: "academic", icon: Lightbulb },
  // กิจกรรม / รางวัล
  trophy: { label: "ถ้วยรางวัล", group: "activity", icon: Trophy },
  medal: { label: "เหรียญ", group: "activity", icon: Medal },
  award: { label: "รางวัล", group: "activity", icon: Award },
  star: { label: "ดาว / เด่น", group: "activity", icon: Star },
  sparkles: { label: "ไฮไลต์", group: "activity", icon: Sparkles },
  party: { label: "งานฉลอง", group: "activity", icon: PartyPopper },
  gallery: { label: "แกลเลอรี", group: "activity", icon: Images },
  camera: { label: "ภาพถ่าย", group: "activity", icon: Camera },
  video: { label: "วิดีโอ", group: "activity", icon: Video },
  film: { label: "ภาพยนตร์", group: "activity", icon: Film },
  // บุคลากร / นักเรียน
  staff: { label: "บุคลากร", group: "people", icon: Users },
  community: { label: "ชุมชน / ผู้ปกครอง", group: "people", icon: UsersRound },
  person: { label: "บุคคล", group: "people", icon: UserRound },
  director: { label: "ผู้บริหาร", group: "people", icon: UserRoundCheck },
  directory: { label: "ทำเนียบ", group: "people", icon: Contact },
  kindergarten: { label: "อนุบาล", group: "people", icon: Baby },
  student: { label: "นักเรียน", group: "people", icon: Backpack },
  care: { label: "ดูแลช่วยเหลือ", group: "people", icon: HandHeart },
  // เอกสาร / ITA / การเงิน
  document: { label: "เอกสาร", group: "docs", icon: FileText },
  approved: { label: "เอกสารรับรอง", group: "docs", icon: FileCheck },
  files: { label: "คลังเอกสาร", group: "docs", icon: Files },
  folder: { label: "โฟลเดอร์", group: "docs", icon: FolderOpen },
  checklist: { label: "รายการ / แบบฟอร์ม", group: "docs", icon: ClipboardList },
  ita: { label: "ITA / ตรวจสอบ", group: "docs", icon: ClipboardCheck },
  transparency: { label: "ความโปร่งใส", group: "docs", icon: ShieldCheck },
  law: { label: "กฎหมาย / ระเบียบ", group: "docs", icon: Scale },
  download: { label: "ดาวน์โหลด", group: "docs", icon: Download },
  attachment: { label: "ไฟล์แนบ", group: "docs", icon: Paperclip },
  archive: { label: "จัดเก็บ", group: "docs", icon: Archive },
  procurement: { label: "จัดซื้อจัดจ้าง", group: "docs", icon: Receipt },
  budget: { label: "งบประมาณ", group: "docs", icon: Wallet },
  stats: { label: "สถิติ", group: "docs", icon: ChartColumn },
  report: { label: "รายงาน", group: "docs", icon: ChartPie },
  // ติดต่อ / สถานที่
  phone: { label: "โทรศัพท์", group: "contact", icon: Phone },
  mail: { label: "อีเมล", group: "contact", icon: Mail },
  location: { label: "ที่ตั้ง", group: "contact", icon: MapPin },
  map: { label: "แผนที่", group: "contact", icon: Map },
  chat: { label: "แชท / ข้อความ", group: "contact", icon: MessageCircle },
  send: { label: "ส่ง", group: "contact", icon: Send },
  link: { label: "ลิงก์", group: "contact", icon: Link },
  external: { label: "เว็บภายนอก", group: "contact", icon: ExternalLink },
  // ชีวิตในโรงเรียน
  health: { label: "อนามัย", group: "life", icon: HeartPulse },
  nurse: { label: "ห้องพยาบาล", group: "life", icon: Stethoscope },
  green: { label: "สิ่งแวดล้อม", group: "life", icon: Leaf },
  tree: { label: "ธรรมชาติ", group: "life", icon: TreePine },
  sun: { label: "กลางวัน / อากาศ", group: "life", icon: Sun },
  moon: { label: "กลางคืน / โหมดมืด", group: "life", icon: Moon },
  bus: { label: "รถรับส่ง", group: "life", icon: Bus },
  lunch: { label: "อาหารกลางวัน", group: "life", icon: Utensils },
  wifi: { label: "อินเทอร์เน็ต", group: "life", icon: Wifi },
  computer: { label: "คอมพิวเตอร์", group: "life", icon: Monitor },
  mobile: { label: "มือถือ / แอป", group: "life", icon: Smartphone },
  heart: { label: "หัวใจ / คุณธรรม", group: "life", icon: Heart },
  accessibility: { label: "การเข้าถึง", group: "life", icon: Accessibility },
  // เครื่องมือระบบ
  search: { label: "ค้นหา", group: "ui", icon: Search },
  settings: { label: "ตั้งค่า", group: "ui", icon: Settings },
  dashboard: { label: "ภาพรวม", group: "ui", icon: LayoutDashboard },
  modules: { label: "ระบบย่อย", group: "ui", icon: Puzzle },
  toggle: { label: "เปิด/ปิด", group: "ui", icon: ToggleRight },
  login: { label: "เข้าสู่ระบบ", group: "ui", icon: LogIn },
  logout: { label: "ออกจากระบบ", group: "ui", icon: LogOut },
  key: { label: "รหัสผ่าน", group: "ui", icon: KeyRound },
  lock: { label: "ล็อก", group: "ui", icon: Lock },
  eye: { label: "แสดง", group: "ui", icon: Eye },
  eyeOff: { label: "ซ่อน", group: "ui", icon: EyeOff },
  click: { label: "คลิก", group: "ui", icon: MousePointerClick },
  back: { label: "ย้อนกลับ", group: "ui", icon: ArrowLeft },
  next: { label: "ถัดไป", group: "ui", icon: ArrowRight },
  chevron: { label: "ลูกศร", group: "ui", icon: ChevronRight },
  menu: { label: "เมนู", group: "ui", icon: Menu },
  close: { label: "ปิด", group: "ui", icon: X },
  add: { label: "เพิ่ม", group: "ui", icon: Plus },
  edit: { label: "แก้ไข", group: "ui", icon: Pencil },
  delete: { label: "ลบ", group: "ui", icon: Trash2 },
  check: { label: "เรียบร้อย", group: "ui", icon: Check },
  alert: { label: "แจ้งเตือนสำคัญ", group: "ui", icon: CircleAlert },
  like: { label: "ถูกใจ", group: "ui", icon: ThumbsUp },
  share: { label: "แชร์", group: "ui", icon: Share2 },
  bookmark: { label: "บันทึก", group: "ui", icon: Bookmark },
  tag: { label: "แท็ก", group: "ui", icon: Tag },
  hash: { label: "หมวด", group: "ui", icon: Hash },
  print: { label: "พิมพ์", group: "ui", icon: Printer },
} satisfies Record<string, Entry>;

export type IconName = keyof typeof ICONS;

export function isIconName(v: unknown): v is IconName {
  return typeof v === "string" && v in ICONS;
}

/** Render a library icon by key (unknown keys fall back to a neutral dot icon). */
export function AppIcon({ name, className = "h-5 w-5", strokeWidth = 1.75, label }: { name: IconName | string; className?: string; strokeWidth?: number; label?: string }) {
  const Icon = isIconName(name) ? ICONS[name].icon : Hash;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined} />;
}
