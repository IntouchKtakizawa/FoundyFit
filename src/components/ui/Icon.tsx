import {
  Accessibility, Activity, Award, BarChart3, BatteryMedium, BedDouble, Bell, BellOff, BellRing, Bike, Brain, Calendar, CalendarCheck,
  CalendarDays, CalendarPlus, CalendarRange, Check, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, ClipboardList, Clock,
  Cloud, Coins, Compass, Copy, Crown, Database, Download, Droplets, Dumbbell, Eye, EyeOff, FileJson, FileSpreadsheet, Filter,
  Flag, Flame, Footprints, Gem, Gift, GlassWater, Globe, GripVertical, Hash, Heart, HeartHandshake, HeartPulse, History, Infinity,
  Info, Languages, Layers, LayoutDashboard, Leaf, Lightbulb, ListChecks, Lock, Medal, Minus, Moon, MoonStar, Mountain, Music,
  NotebookPen, Orbit, Palette, PartyPopper, Pause, Pencil, PersonStanding, Play, Plus, Repeat, RotateCcw, Route, Scale, School,
  Search, Settings, Shield, ShieldCheck, Shirt, ShoppingBag, Shuffle, Smartphone, Smile, Snowflake, Sparkles, Square, Star,
  StickyNote, Store, Sun, Sunrise, Swords, Target, Timer, Trash2, Trees, TrendingUp, Trophy, Upload, User, Users, Watch, Waves,
  X, Zap, type LucideIcon, type LucideProps,
} from 'lucide-react';

// Explicit registry keeps the bundle small (no "import every icon").
const REGISTRY: Record<string, LucideIcon> = {
  Accessibility, Activity, Award, BarChart3, BatteryMedium, BedDouble, Bell, BellOff, BellRing, Bike, Brain, Calendar, CalendarCheck,
  CalendarDays, CalendarPlus, CalendarRange, Check, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, ClipboardList, Clock,
  Cloud, Coins, Compass, Copy, Crown, Database, Download, Droplets, Dumbbell, Eye, EyeOff, FileJson, FileSpreadsheet, Filter,
  Flag, Flame, Footprints, Gem, Gift, GlassWater, Globe, GripVertical, Hash, Heart, HeartHandshake, HeartPulse, History, Infinity,
  Info, Languages, Layers, LayoutDashboard, Leaf, Lightbulb, ListChecks, Lock, Medal, Minus, Moon, MoonStar, Mountain, Music,
  NotebookPen, Orbit, Palette, PartyPopper, Pause, Pencil, PersonStanding, Play, Plus, Repeat, RotateCcw, Route, Scale, School,
  Search, Settings, Shield, ShieldCheck, Shirt, ShoppingBag, Shuffle, Smartphone, Smile, Snowflake, Sparkles, Square, Star,
  StickyNote, Store, Sun, Sunrise, Swords, Target, Timer, Trash2, Trees, TrendingUp, Trophy, Upload, User, Users, Watch, Waves,
  X, Zap,
};

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = REGISTRY[name] ?? Sparkles;
  return <C aria-hidden {...props} />;
}
