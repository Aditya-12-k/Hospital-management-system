import React from 'react';
import './Skeleton.css';

export const Skeleton = ({ width, height, circle, count = 1, className = '' }) => {
  return Array.from({ length: count }).map((_, i) => (
    <div
      key={i}
      className={`skeleton ${circle ? 'skeleton-circle' : ''} ${className}`}
      style={{ width: width || '100%', height: height || '20px', borderRadius: circle ? '50%' : '8px' }}
    />
  ));
};

export const TableSkeleton = ({ rows = 5, cols = 5 }) => (
  <div className="skeleton-table">
    <div className="skeleton-row skeleton-header">
      {Array.from({ length: cols }).map((_, i) => <Skeleton key={i} height="14px" />)}
    </div>
    {Array.from({ length: rows }).map((_, i) => (
      <div className="skeleton-row" key={i}>
        {Array.from({ length: cols }).map((_, j) => <Skeleton key={j} height="16px" />)}
      </div>
    ))}
  </div>
);

export const CardSkeleton = ({ count = 4 }) => (
  <div className="skeleton-cards">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="skeleton-card">
        <Skeleton height="24px" width="60%" />
        <Skeleton height="36px" width="40%" />
        <Skeleton height="14px" width="80%" />
      </div>
    ))}
  </div>
);

export const ProfileSkeleton = () => (
  <div className="skeleton-profile">
    <div className="skeleton-profile-header">
      <Skeleton width="60px" height="60px" circle />
      <div style={{ flex: 1 }}>
        <Skeleton height="22px" width="200px" />
        <Skeleton height="14px" width="150px" />
      </div>
    </div>
    <div className="skeleton-profile-body">
      <Skeleton height="16px" count={6} />
    </div>
  </div>
);