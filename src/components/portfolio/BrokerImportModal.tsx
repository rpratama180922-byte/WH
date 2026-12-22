import React from 'react';
import { BrokerCsvImportModal } from './BrokerCsvImportModal.tsx';

interface BrokerImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (importedCount: number) => void;
}

export const BrokerImportModal: React.FC<BrokerImportModalProps> = ({
  isOpen,
  onClose,
}) => {
  return <BrokerCsvImportModal open={isOpen} onClose={onClose} />;
};
