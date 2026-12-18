import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  FiGrid, FiUsers, FiUserPlus, FiCalendar, FiDollarSign,
  FiFileText, FiActivity, FiPhone, FiChevronLeft, FiChevronRight, FiMenu,
  FiUserCheck
} from 'react-icons/fi';
import './Sidebar.css';

const Sidebar = () => {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem('sidebarCollapsed');
    return saved === 'true';
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('sidebarCollapsed', collapsed);
    document.documentElement.style.setProperty(
      '--sidebar-width',
      collapsed ? '72px' : '260px'
    );
  }, [collapsed]);

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileOpen(false);
  }, []);

  if (!user) return null;

  const menus = {
    admin: [
      { path: '/dashboard', label: 'Dashboard', icon: <FiGrid /> },
      { path: '/patients', label: 'Patients', icon: <FiUsers /> },
      { path: '/doctors', label: 'Doctors', icon: <FiUserPlus /> },
      { path: '/appointments', label: 'Appointments', icon: <FiCalendar /> },
      { path: '/admin/walk-in', label: 'Walk-In', icon: <FiUserCheck /> },
      { path: '/billing', label: 'Billing', icon: <FiDollarSign /> },
      { path: '/reports', label: 'Reports', icon: <FiFileText /> },
      { path: '/emergency', label: 'Emergency', icon: <FiPhone /> }
    ],
    doctor: [
      { path: '/doctors', label: 'My Profile', icon: <FiUserPlus /> },
      { path: '/appointments', label: 'Appointments', icon: <FiCalendar /> },
      { path: '/patients', label: 'Patients', icon: <FiUsers /> },
      { path: '/billing', label: 'Bills', icon: <FiDollarSign /> },
      { path: '/emergency', label: 'Emergency', icon: <FiPhone /> }
    ],
    patient: [
      { path: '/patients', label: 'My Profile', icon: <FiUsers /> },
      { path: '/appointments', label: 'Appointments', icon: <FiCalendar /> },
      { path: '/doctors', label: 'Doctors', icon: <FiUserPlus /> },
      { path: '/billing', label: 'My Bills', icon: <FiDollarSign /> },
      { path: '/emergency', label: 'Emergency', icon: <FiPhone /> }
    ]
  };

  const items = menus[user.role] || [];

  return (
    <>
      {/* Mobile hamburger button */}
      <button
        className="sidebar-mobile-toggle"
        onClick={() => setMobileOpen(!mobileOpen)}
        title="Toggle menu"
      >
        <FiMenu size={22} />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <img src={require('../../assets/logo.svg').default} alt="Logo" className="brand-logo" style={{ width: collapsed ? '32px' : '40px', height: collapsed ? '32px' : '40px' }} />
          {!collapsed && (
            <div className="brand-text">
              <h3>HMS</h3>
              <span>Healthcare Portal</span>
            </div>
          )}
        </div>

        {/* Toggle button */}
        <button
          className="sidebar-toggle-btn"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <FiChevronRight size={16} /> : <FiChevronLeft size={16} />}
        </button>

        <nav className="sidebar-nav">
          {!collapsed && <div className="sidebar-section">MENU</div>}
          {items.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : ''}
            >
              <span className="sidebar-link-icon">{item.icon}</span>
              {!collapsed && <span className="sidebar-link-label">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {!collapsed && (
          <div className="sidebar-footer">
            <p>© 2026 HMS v2.0</p>
          </div>
        )}
      </div>
    </>
  );
};

export default Sidebar;