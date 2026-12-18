import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { FiHome, FiAlertTriangle } from 'react-icons/fi';
import './NotFound.css';

const NotFound = () => {
  const { user } = useAuth();
  const home = !user ? '/login' : user.role === 'admin' ? '/dashboard' : '/appointments';

  return (
    <div className="not-found-page">
      <div className="not-found-content">
        <div className="not-found-icon"><FiAlertTriangle size={64} /></div>
        <h1>404</h1>
        <h2>Page Not Found</h2>
        <p>The page you are looking for doesn't exist or has been moved.</p>
        <Link to={home} className="btn btn-primary">
          <FiHome /> Go Home
        </Link>
      </div>
    </div>
  );
};

export default NotFound;