import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { Route, Routes, useLocation, NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Radio,
  SlidersHorizontal,
  FlaskConical,
  Network,
  Sun,
  Moon,
  Shield,
} from "lucide-react";
import DashboardPage from "./pages/DashboardPage";
import LiveStreamPage from "./pages/LiveStreamPage";
import ThresholdsPage from "./pages/ThresholdsPage";
import SimulationPage from "./pages/SimulationPage";
import ArchitecturePage from "./pages/ArchitecturePage";

const App = () => {
  const location = useLocation();
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const stored = window.localStorage.getItem("theme");
    const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    return stored === "light" || stored === "dark"
      ? stored
      : preferredDark
        ? "dark"
        : "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    window.localStorage.setItem("theme", theme);
  }, [theme]);

  const navItems = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
    { to: "/live", label: "Live Stream", icon: Radio },
    { to: "/thresholds", label: "Thresholds", icon: SlidersHorizontal },
    { to: "/simulation", label: "Simulation", icon: FlaskConical },
    { to: "/architecture", label: "Architecture", icon: Network },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      {/* Sidebar for desktop */}
      <aside className="fixed left-0 top-0 z-40 hidden h-screen w-[220px] flex-col border-r border-[var(--border)] bg-[var(--surface)] lg:flex">
        <div className="flex items-center gap-2.5 px-5 pt-6 pb-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand)] text-white">
            <Shield size={16} strokeWidth={2.5} />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight text-[var(--text)]">FraudOptima</p>
            <p className="text-[10px] text-[var(--muted)] leading-tight">Control Center</p>
          </div>
        </div>

        <nav className="mt-6 flex flex-1 flex-col gap-0.5 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  [
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150",
                    isActive
                      ? "bg-[var(--brand-muted)] text-[var(--brand)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]",
                  ].join(" ")
                }
              >
                <Icon size={16} strokeWidth={2} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] px-3 py-3">
          <button
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--text-secondary)] transition-all duration-150 hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            {theme === "dark" ? "Light Mode" : "Dark Mode"}
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--brand)] text-white">
            <Shield size={14} strokeWidth={2.5} />
          </div>
          <span className="text-sm font-semibold text-[var(--text)]">FraudOptima</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            className="flex items-center justify-center rounded-md p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-[var(--border)] bg-[var(--surface)] py-1.5 lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                [
                  "flex flex-col items-center gap-0.5 rounded-md px-3 py-1.5 text-[10px] font-medium transition-colors",
                  isActive
                    ? "text-[var(--brand)]"
                    : "text-[var(--muted)]",
                ].join(" ")
              }
            >
              <Icon size={18} strokeWidth={2} />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      {/* Main content */}
      <main className="lg:ml-[220px]">
        <div className="mx-auto max-w-[1400px] px-5 py-6 pb-20 lg:px-8 lg:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <Routes location={location}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/live" element={<LiveStreamPage />} />
                <Route path="/thresholds" element={<ThresholdsPage />} />
                <Route path="/simulation" element={<SimulationPage />} />
                <Route path="/architecture" element={<ArchitecturePage />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
};

export default App;
