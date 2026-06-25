import React from 'react';

export function PremiumButton({ children, onClick, disabled, variant = 'primary', style }) {
  const getBtnClass = () => {
    switch (variant) {
      case 'primary': return 'btn btn-primary';
      case 'secondary': return 'btn btn-secondary';
      case 'danger': return 'btn btn-danger';
      default: return 'btn';
    }
  };

  return (
    <button 
      onClick={onClick} 
      disabled={disabled} 
      className={getBtnClass()} 
      style={style}
    >
      {children}
    </button>
  );
}
