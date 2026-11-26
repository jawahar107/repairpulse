import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { timeAgo } from '../lib/format.js';
import { Avatar } from './ui.jsx';

const NAV = {
  guest: [['/', 'Find technicians']],
  customer: [['/', 'Find technicians'], ['/request/new', 'New request'], ['/requests', 'My requests']],
  technician: [['/tech', 'Dashboard']],
  admin: [['/', 'Find technicians'], ['/admin', 'Admin']],
};

function NotificationBell() {
  const { notifications, unread, markAllRead, user } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'));

  useEffect(() => {
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const toggle = () => {
    setOpen((o) => !o);
    if (!open && unread) markAllRead();
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label={`Notifications, ${unread} unread`}>
        <span className="text-xl">🔔</span>
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-[1500] mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="font-bold text-slate-900">Notifications</h3>
            {permission === 'default' && (
              <button className="text-xs font-semibold text-brand-700 hover:underline" onClick={async () => setPermission(await Notification.requestPermission())}>
                Enable browser alerts
              </button>
            )}
          </div>
          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">No notifications yet.</li>}
            {notifications.map((n) => (
              <li key={n.id}>
                <button
                  className="block w-full px-4 py-3 text-left hover:bg-slate-50"
                  onClick={() => {
                    setOpen(false);
                    if (n.requestId) navigate(user.role === 'technician' && n.type === 'request_new' ? '/tech' : `/requests/${n.requestId}`);
                  }}
                >
                  <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  {n.body && <p className="text-sm text-slate-600">{n.body}</p>}
                  <p className="mt-0.5 text-xs text-slate-400">{timeAgo(n.createdAt)}</p>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full p-0.5 hover:ring-2 hover:ring-slate-200" aria-label="Account menu">
        <Avatar name={user.name} size="sm" />
      </button>
      {open && (
        <div className="absolute right-0 z-[1500] mt-2 w-60 rounded-2xl bg-white py-2 shadow-xl ring-1 ring-slate-200" onMouseLeave={() => setOpen(false)}>
          <div className="border-b border-slate-100 px-4 pb-2">
            <p className="font-semibold text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500">{user.email}</p>
            <p className="mt-1 text-xs font-semibold capitalize text-brand-700">{user.role}</p>
          </div>
          <button
            className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
            onClick={() => {
              setOpen(false);
              logout();
              navigate('/');
            }}
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, checking } = useAuth();
  const links = NAV[user?.role ?? 'guest'];
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-[1100] border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
          <Link to={user?.role === 'technician' ? '/tech' : '/'} className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-lg text-white">⚡</span>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Repair<span className="text-brand-600">Pulse</span>
            </span>
          </Link>
          <nav className="hidden gap-1 md:flex">
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {!checking && user && <NotificationBell />}
            {!checking && (user ? <UserMenu /> : (
              <>
                <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">Log in</Link>
                <Link to="/register" className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700">Sign up</Link>
              </>
            ))}
          </div>
        </div>
        {/* Mobile nav */}
        <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-2 py-1.5 md:hidden">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600'}`}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        RepairPulse · Real-time local repair technician availability & service coordination
      </footer>
    </div>
  );
}
