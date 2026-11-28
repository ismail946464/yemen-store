import React from 'react';
import { X, MessageCircle, Phone, Mail, Facebook, Send, ExternalLink, MessageSquare, Globe } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { buildContactHref, getContactDefaultLabel, type PlatformContactItem } from '../lib/contactUtils';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  contacts: PlatformContactItem[];
  getThemeClasses: (type: any) => string;
}

export default function ContactModal({ isOpen, onClose, title, contacts, getThemeClasses }: ContactModalProps) {
  const navigate = useNavigate();

  const getIcon = (type: string) => {
    switch (type) {
      case 'whatsapp': return <MessageCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
      case 'telegram': return <Send className="w-5 h-5 text-sky-600 dark:text-sky-400" />;
      case 'facebook': return <Facebook className="w-5 h-5 text-blue-600 dark:text-blue-400" />;
      case 'phone': return <Phone className="w-5 h-5 text-[#111214] dark:text-[#F4F4F2]" />;
      case 'email': return <Mail className="w-5 h-5 text-rose-600 dark:text-rose-400" />;
      case 'chat': return <MessageSquare className="w-5 h-5 text-[#111214] dark:text-[#F4F4F2]" />;
      case 'website': return <Globe className="w-5 h-5 text-[#5C5B57] dark:text-zinc-400" />;
      default: return <ExternalLink className="w-5 h-5 text-[#5C5B57] dark:text-zinc-400" />;
    }
  };

  const handleClick = (e: React.MouseEvent, contact: PlatformContactItem) => {
    if (contact.type === 'chat') {
      e.preventDefault();
      onClose();
      navigate(contact.value === 'admin' || !contact.value ? '/contact?to=admin' : `/contact?to=${contact.value}`);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" dir="rtl">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60"
      />
      <div className="relative bg-white dark:bg-[#131519] rounded-xl border border-[#E5E2DA] dark:border-[#232730] shadow-xl w-full max-w-sm overflow-hidden transition-transform duration-150">
            <div className="px-5 py-4 bg-[#FAF9F6] dark:bg-[#101216] border-b border-[#E5E2DA] dark:border-[#232730] flex justify-between items-center">
              <h3 className="font-display text-base font-bold text-[#111214] dark:text-[#F4F4F2] truncate">{title}</h3>
              <button
                onClick={onClose}
                className="w-11 h-11 -ml-2 rounded-lg flex items-center justify-center text-[#5C5B57] dark:text-zinc-400 hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] transition"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-2.5 max-h-[60vh] overflow-y-auto">
              {contacts.length > 0 ? contacts.map((contact, index) => (
                <a
                  key={index}
                  href={buildContactHref(contact)}
                  onClick={(e) => handleClick(e, contact)}
                  target={contact.type === 'chat' || contact.type === 'phone' || contact.type === 'email' ? undefined : '_blank'}
                  rel="noopener noreferrer"
                  className="flex items-center gap-3.5 p-3 min-h-[56px] bg-[#FAF9F6] dark:bg-[#101216] rounded-lg border border-[#E5E2DA] dark:border-[#232730] hover:border-[#111214] dark:hover:border-zinc-500 transition group"
                >
                  <div className="w-10 h-10 bg-white dark:bg-[#1C1F26] border border-[#E5E2DA] dark:border-[#232730] rounded-lg flex items-center justify-center shrink-0">
                    {getIcon(contact.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-[#5C5B57] dark:text-zinc-400 tracking-tight">
                      {contact.label || getContactDefaultLabel(contact.type)}
                    </p>
                    <p className="text-sm font-bold text-[#111214] dark:text-[#F4F4F2] truncate" dir="ltr">
                      {contact.value}
                    </p>
                  </div>
                  <div className={`${getThemeClasses('text')} opacity-60 group-hover:opacity-100 transition shrink-0`}>
                    {contact.type === 'chat' ? <MessageSquare className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
                  </div>
                </a>
              )) : (
                <div className="text-center py-8 space-y-3">
                  <p className="text-sm font-medium text-[#5C5B57] dark:text-zinc-400">
                    لم يتم إضافة قنوات تواصل خارجية بعد
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/contact?to=admin');
                    }}
                    className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>مراسلة الإدارة مباشرة</span>
                  </button>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-[#FAF9F6] dark:bg-[#101216] border-t border-[#E5E2DA] dark:border-[#232730] text-xs text-[#5C5B57] dark:text-zinc-400 text-center font-medium">
              نشكركم على تواصلكم معنا دائماً
            </div>
      </div>
    </div>
  );
}
