import React, { createContext, useContext, useState, ReactNode } from 'react';

export type RoleType = 'Cybersecurity Analyst' | 'Data Analyst' | 'Full Platform';

interface RoleContextType {
  role: RoleType;
  setRole: (role: RoleType) => void;
  isCyber: boolean;
  isData: boolean;
  isAll: boolean;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export const RoleProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [role, setRole] = useState<RoleType>('Full Platform');

  return (
    <RoleContext.Provider
      value={{
        role,
        setRole,
        isCyber: role === 'Cybersecurity Analyst',
        isData: role === 'Data Analyst',
        isAll: role === 'Full Platform',
      }}
    >
      {children}
    </RoleContext.Provider>
  );
};

export const useRole = () => {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
};
