import React from 'react';
import { RefreshCw } from 'lucide-react';

interface CatalogRefreshNoticeProps {
  isLoading?: boolean;
  isRefreshing?: boolean;
  loadingLabel?: string;
  refreshingLabel?: string;
  className?: string;
}

export const CatalogRefreshNotice: React.FC<CatalogRefreshNoticeProps> = ({
  isLoading = false,
  isRefreshing = false,
  loadingLabel = 'جاري مزامنة البيانات المباشرة...',
  refreshingLabel = 'جاري تحديث البيانات المباشرة...',
  className = '',
}) => {
  const active = isRefreshing || isLoading;
  if (!active) return null;

  const label = isRefreshing ? refreshingLabel : loadingLabel;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 text-xs font-medium text-[#DFC89B] ${className}`}
    >
      <RefreshCw className="w-3.5 h-3.5 text-[#C9A96B] animate-spin shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
};

interface CatalogRefreshBarProps {
  active?: boolean;
  className?: string;
}

export const CatalogRefreshBar: React.FC<CatalogRefreshBarProps> = ({
  active = false,
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`catalog-shimmer-track transition-opacity duration-200 ${
        active ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    >
      <div className={active ? 'catalog-shimmer-bar' : ''} />
    </div>
  );
};
