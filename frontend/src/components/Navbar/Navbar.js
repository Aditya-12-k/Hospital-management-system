import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { FiLogOut, FiUser, FiMoon, FiSun } from 'react-icons/fi';
import './Navbar.css';

const Navbar = () => {
  const { user, logout, darkMode, toggleDarkMode } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <h2>Hospital Management System</h2>
      </div>
      <div className="navbar-right">
        <button className="navbar-icon-btn" onClick={toggleDarkMode} title="Toggle theme">
          {darkMode ? <FiSun size={18} /> : <FiMoon size={18} />}
        </button>
        <div className="navbar-user">
          <div className="navbar-avatar"><FiUser size={16} /></div>
          <div className="navbar-user-info">
            <span className="navbar-user-name">{user.name}</span>
            <span className={`navbar-role role-${user.role}`}>{user.role}</span>
          </div>
        </div>
        <button className="navbar-logout" onClick={() => { logout(); navigate('/login'); }} title="Logout">
          <FiLogOut size={16} /><span>Logout</span>
        </button>
      </div>
    </nav>
  );
};

export default Navbar;