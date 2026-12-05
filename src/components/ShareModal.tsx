import React, { useState, useEffect, useId, useMemo } from 'react';
import { X, Globe, Copy, Check, Lock, Share2, Smartphone, Facebook, Twitter } from 'lucide-react';
import { supabase } from '../services/supabase';
import { Modal } from './Modal';
import type { ToastType } from './Toast';
import { useI18n } from '../i18n/useI18n';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  tripId: string | null;
  tripTitle: string;
  onNotify?: (message: string, type: ToastType) => void;
}

const LineIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
    <path d="M19.36 7c-.1-.76-.43-1.46-.93-2.07-.5-.6-1.14-1.09-1.87-1.42C15.09 2.45 13.56 2 12 2s-3.09.45-4.56 1.51c-.73.33-1.37.82-1.87 1.42-.5.61-.83 1.31-.93 2.07C4.15 8.56 4 9.94 4 11.5c0 1.56.15 2.94.64 4.5.1.76.43 1.46.93 2.07.5.6 1.14 1.09 1.87 1.42 1.47 1.06 3 1.51 4.56 1.51 1.56 0 3.09-.45 4.56-1.51.73-.33 1.37-.82 1.87-1.42.5-.61.83-1.31.93-2.07.49-1.56.64-2.94.64-4.5 0-1.56-.15-2.94-.64-4.5zM12 20c-4.41 0-8-2.91-8-6.5S7.59 7 12 7s8 2.91 8 6.5-3.59 6.5-8 6.5zm.26-9.13h-2.52v-2.5h-1.3v6.3h3.82v-1.3h-2.52v-2.5z" />
  </svg>
);

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
);

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  tripId,
  tripTitle,
  onNotify,
}) => {
  const { t } = useI18n();
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const titleId = useId();
  const shareUrlId = useId();

  const canNativeShare = typeof navigator !== 'undefined' && !!navigator.share;
  const shareUrl = useMemo(() => {
    if (!tripId || typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}?share=${tripId}`;
  }, [tripId]);

  useEffect(() => {
    if (!isOpen || !tripId) return;
    let active = true;

    supabase
      .from('trips')
      .select('is_public')
      .eq('id', tripId)
      .single()
      .then(({ data }) => {
        if (!active) return;
        if (data) {
          setIsPublic(data.is_public || false);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, tripId]);

  const togglePublic = async () => {
    if (!tripId) return;
    const newValue = !isPublic;
    setIsPublic(newValue);

    const { error } = await supabase
      .from('trips')
      .update({ is_public: newValue })
      .eq('id', tripId);

    if (error) {
      console.error('Failed to update public status', error);
      setIsPublic(!newValue);
      onNotify?.(t('share.updateError'), 'error');
    } else {
      onNotify?.(newValue ? t('share.enabledToast') : t('share.disabledToast'), 'info');
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify?.(t('share.copiedToast'), 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.(t('share.copyManualToast'), 'warning');
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: tripTitle,
        text: t('share.nativeShareText', { title: tripTitle }),
        url: shareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const getSocialLink = (platform: 'line' | 'whatsapp' | 'facebook' | 'twitter') => {
    const text = encodeURIComponent(t('share.socialMessage', { title: tripTitle }));
    const url = encodeURIComponent(shareUrl);

    switch (platform) {
      case 'line':
        return `https://line.me/R/msg/text/?${text}%20${url}`;
      case 'whatsapp':
        return `https://wa.me/?text=${text}%20${url}`;
      case 'facebook':
        return `https://www.facebook.com/sharer/sharer.php?u=${url}`;
      case 'twitter':
        return `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId={titleId} maxWidthClass="sm:max-w-lg">
      <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
        <h1 id={titleId} className="text-xl font-bold text-gray-800 flex items-center gap-2">
          <Share2 className="w-5 h-5 text-indigo-600" aria-hidden="true" />
          {t('share.title')}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('share.closeAria')}
          className="p-2 hover:bg-gray-200 rounded-full transition-colors"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>
      </div>

      <div className="p-6 space-y-6 pb-10 sm:pb-6 overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`p-3 rounded-full ${
                isPublic ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-500'
              }`}
            >
              {isPublic ? <Globe className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="font-bold text-gray-900">{t('share.publicAccess')}</h2>
              <p className="text-xs text-gray-500">
                {isPublic ? t('share.publicDesc') : t('share.privateDesc')}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isPublic}
            aria-label={t('share.toggleAria')}
            onClick={togglePublic}
            disabled={loading || !tripId}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out disabled:opacity-50 ${
              isPublic ? 'bg-indigo-600' : 'bg-gray-200'
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                isPublic ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {isPublic && (
          <div className="animate-fadeIn space-y-4">
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold text-sm shadow-md shadow-indigo-200 hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
              >
                <Smartphone className="w-5 h-5" aria-hidden="true" />
                {t('share.nativeShare')}
              </button>
            )}

            <div>
              <p className="block text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wider">
                {t('share.socialShare')}
              </p>
              <div className="grid grid-cols-4 gap-2">
                <a
                  href={getSocialLink('line')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-gray-50 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-full bg-[#06C755] text-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                    <LineIcon />
                  </div>
                  <span className="text-[11px] font-medium text-gray-600">Line</span>
                </a>
                <a
                  href={getSocialLink('whatsapp')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-gray-50 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                    <WhatsAppIcon />
                  </div>
                  <span className="text-[11px] font-medium text-gray-600">WhatsApp</span>
                </a>
                <a
                  href={getSocialLink('facebook')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-gray-50 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-full bg-[#1877F2] text-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                    <Facebook className="w-5 h-5" fill="currentColor" aria-hidden="true" />
                  </div>
                  <span className="text-[11px] font-medium text-gray-600">Facebook</span>
                </a>
                <a
                  href={getSocialLink('twitter')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-gray-50 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                    <Twitter className="w-5 h-5" fill="currentColor" aria-hidden="true" />
                  </div>
                  <span className="text-[11px] font-medium text-gray-600">X</span>
                </a>
              </div>
            </div>

            <div className="h-px bg-gray-100" />

            <div>
              <label
                htmlFor={shareUrlId}
                className="block text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wider"
              >
                {t('share.copyLink')}
              </label>
              <div className="flex gap-2">
                <input
                  id={shareUrlId}
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-700 focus:outline-none select-all"
                />
                <button
                  type="button"
                  onClick={copyToClipboard}
                  className={`px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-bold transition-all shrink-0 ${
                    copied
                      ? 'bg-green-50 text-green-700 border border-green-200'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
                  }`}
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? t('share.copied') : t('share.copy')}
                </button>
              </div>
            </div>
            <p className="mt-2 text-xs text-gray-500 text-center">
              {t('share.viewerNote')}
            </p>
          </div>
        )}

        {!tripId && (
          <div className="bg-orange-50 text-orange-700 p-4 rounded-xl text-sm flex items-start gap-2">
            <span aria-hidden="true">⚠️</span>
            <p>{t('share.saveFirstNote')}</p>
          </div>
        )}
      </div>
    </Modal>
  );
};
