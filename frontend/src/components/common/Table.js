import React, { useState } from 'react';
import { FiChevronUp, FiChevronDown } from 'react-icons/fi';
import './Table.css';

const Table = ({ columns, data, actions, onSort, sortBy, sortOrder }) => {
  const [localSort, setLocalSort] = useState({ field: '', order: 'asc' });

  const handleSort = (col) => {
    if (!col.sortable) return;
    const field = col.accessor || col.sortKey;
    if (!field) return;

    if (onSort) {
      onSort(field, sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setLocalSort(prev => ({
        field,
        order: prev.field === field && prev.order === 'asc' ? 'desc' : 'asc'
      }));
    }
  };

  let sortedData = [...data];
  if (!onSort && localSort.field) {
    sortedData.sort((a, b) => {
      const aVal = a[localSort.field] || '';
      const bVal = b[localSort.field] || '';
      if (typeof aVal === 'number') return localSort.order === 'asc' ? aVal - bVal : bVal - aVal;
      return localSort.order === 'asc'
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
  }

  const activeSort = onSort ? sortBy : localSort.field;
  const activeOrder = onSort ? sortOrder : localSort.order;

  return (
    <div className="table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col, i) => (
              <th
                key={i}
                onClick={() => handleSort(col)}
                className={col.sortable ? 'sortable' : ''}
                style={{ minWidth: col.width || 'auto' }}
              >
                <div className="th-content">
                  <span>{col.header}</span>
                  {col.sortable && (
                    <span className="sort-icons">
                      <FiChevronUp size={12} className={activeSort === (col.accessor || col.sortKey) && activeOrder === 'asc' ? 'active' : ''} />
                      <FiChevronDown size={12} className={activeSort === (col.accessor || col.sortKey) && activeOrder === 'desc' ? 'active' : ''} />
                    </span>
                  )}
                </div>
              </th>
            ))}
            {actions && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {sortedData.length === 0 ? (
            <tr><td colSpan={columns.length + (actions ? 1 : 0)} className="no-data">No records found</td></tr>
          ) : (
            sortedData.map((row, ri) => (
              <tr key={ri}>
                {columns.map((col, ci) => (
                  <td key={ci}>{col.render ? col.render(row) : row[col.accessor]}</td>
                ))}
                {actions && <td className="actions-cell">{actions(row)}</td>}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default Table;