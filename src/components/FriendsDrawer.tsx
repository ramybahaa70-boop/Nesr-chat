import React, { useState } from 'react';
import { X, Users, MessageCircle, UserCheck, UserX, Trash2, Check } from 'lucide-react';
import { getGenderLabel, getNationalityLabel, getRegion } from '../shared/prompts';
import type { FriendRequestSummary, FriendSummary, Lang } from '../shared/types';

interface FriendsDrawerProps {
  open: boolean;
  lang: Lang;
  friends: FriendSummary[];
  requests: FriendRequestSummary[];
  notice?: string | null;
  onClose: () => void;
  onRespondRequest: (requestId: string, accept: boolean) => void;
  onInviteFriend: (friendId: string) => void;
  onRemoveFriend: (friendId: string) => void;
}

export const FriendsDrawer: React.FC<FriendsDrawerProps> = ({
  open,
  lang,
  friends,
  requests,
  notice,
  onClose,
  onRespondRequest,
  onInviteFriend,
  onRemoveFriend,
}) => {
  const isAr = lang === 'ar';
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  if (!open) return null;

  const incoming = requests.filter((r) => r.direction === 'incoming');
  const outgoing = requests.filter((r) => r.direction === 'outgoing');
  const onlineCount = friends.filter((f) => f.status === 'online' || f.status === 'in_room').length;

  const formatIdentity = (regionCode: string, gender: FriendSummary['gender']) => {
    const reg = getRegion(regionCode);
    const nat = getNationalityLabel(regionCode, gender, lang);
    const gLabel = gender ? getGenderLabel(gender, lang) : null;
    return {
      flag: reg.flag,
      label: gLabel ? `${nat} · ${gLabel}` : nat,
    };
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'الأصدقاء' : 'Friends'}
    >
      <div
        className="w-full max-w-md h-full bg-white dark:bg-[#121A26] border-s border-[#DFE3EA] dark:border-[#222E40] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DFE3EA] dark:border-[#1E2838] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#E6AD3A]/15 text-[#B68216] dark:text-[#E6AD3A] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0F1724] dark:text-[#F2F4F7]">
                {isAr ? 'الأصدقاء' : 'Friends'}
              </h2>
              <p className="text-[11px] text-[#566376] dark:text-[#9AA7BA] tabular-nums">
                {isAr
                  ? `${onlineCount} متصل الآن · ${friends.length} صديق`
                  : `${onlineCount} online · ${friends.length} friends`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="h-9 w-9 rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA] hover:text-[#0F1724] dark:hover:text-[#F2F4F7] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Notice */}
        {notice && (
          <div className="mx-5 mt-4 px-3.5 py-2.5 rounded-xl bg-[#E6AD3A]/15 border border-[#E6AD3A]/35 text-xs font-semibold text-[#6B4E12] dark:text-[#F3CA6B]">
            {notice}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto ts-scroll p-5 space-y-6">
          {/* Incoming Friend Requests */}
          {incoming.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-bold text-[#B68216] dark:text-[#E6AD3A]">
                {isAr ? `طلبات صداقة واردة (${incoming.length})` : `Incoming Requests (${incoming.length})`}
              </h3>
              <div className="space-y-2">
                {incoming.map((req) => {
                  const id = formatIdentity(req.fromRegion, req.fromGender);
                  return (
                    <div
                      key={req.id}
                      className="p-3.5 rounded-2xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#E6AD3A]/35 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-lg shrink-0">{id.flag}</span>
                        <span className="text-sm font-semibold truncate">{id.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRespondRequest(req.id, true)}
                          className="h-8 px-3 rounded-lg text-xs font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isAr ? 'قبول' : 'Accept'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondRequest(req.id, false)}
                          aria-label={isAr ? 'رفض' : 'Decline'}
                          className="h-8 w-8 rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA] hover:text-[#B8412F] dark:hover:text-[#F09A8C] flex items-center justify-center cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Friends List */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold text-[#566376] dark:text-[#9AA7BA]">
              {isAr ? `قائمة الأصدقاء (${friends.length})` : `Your Friends (${friends.length})`}
            </h3>
            {friends.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#1E2838] text-center space-y-2">
                <div className="w-10 h-10 mx-auto rounded-full bg-[#E6AD3A]/12 text-[#B68216] dark:text-[#E6AD3A] flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#0F1724] dark:text-[#F2F4F7]">
                  {isAr ? 'لا يوجد أصدقاء بعد' : 'No friends yet'}
                </p>
                <p className="text-xs text-[#566376] dark:text-[#9AA7BA] leading-relaxed">
                  {isAr
                    ? 'أثناء أي محادثة اضغط "إضافة صديق". بمجرد موافقة الطرف الآخر سيظهر هنا بحالته المباشرة وتقدروا تدخلوا شات خاص مشفّر في أي وقت.'
                    : 'Tap "Add Friend" inside any chat. Once accepted, your friend appears here with live online status for private encrypted chats anytime.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {friends.map((friend) => {
                  const id = formatIdentity(friend.region, friend.gender);
                  const isOnline = friend.status === 'online';
                  const isBusy = friend.status === 'in_room';
                  return (
                    <div
                      key={friend.id}
                      className="p-3.5 rounded-2xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#1E2838] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                          <span className="shrink-0">{id.flag}</span>
                          <span className="truncate">{id.label}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isOnline
                                ? 'bg-[#22C55E]'
                                : isBusy
                                  ? 'bg-[#E6AD3A]'
                                  : 'bg-[#64748B]'
                            }`}
                          />
                          <span
                            className={
                              isOnline
                                ? 'text-[#15803D] dark:text-[#4ADE80]'
                                : isBusy
                                  ? 'text-[#B68216] dark:text-[#E6AD3A]'
                                  : 'text-[#566376] dark:text-[#9AA7BA]'
                            }
                          >
                            {isOnline
                              ? isAr
                                ? 'متصل الآن'
                                : 'Online now'
                              : isBusy
                                ? isAr
                                  ? 'في محادثة حالياً'
                                  : 'In a chat'
                                : isAr
                                  ? 'غير متصل'
                                  : 'Offline'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {confirmRemoveId === friend.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] cursor-pointer"
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onRemoveFriend(friend.id);
                                setConfirmRemoveId(null);
                              }}
                              className="h-8 px-2.5 rounded-lg text-xs font-bold bg-[#B8412F] text-white cursor-pointer"
                            >
                              {isAr ? 'إزالة' : 'Remove'}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={!isOnline}
                              onClick={() => onInviteFriend(friend.id)}
                              className="h-8 px-3 rounded-lg text-xs font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>{isAr ? 'محادثة' : 'Chat'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(friend.id)}
                              aria-label={isAr ? 'إزالة صديق' : 'Remove friend'}
                              title={isAr ? 'إزالة صديق' : 'Remove friend'}
                              className="h-8 w-8 rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA] hover:text-[#B8412F] dark:hover:text-[#F09A8C] flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Outgoing Pending Requests */}
          {outgoing.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold text-[#566376] dark:text-[#9AA7BA]">
                {isAr ? `طلبات مرسلة (${outgoing.length})` : `Sent Requests (${outgoing.length})`}
              </h3>
              <div className="space-y-1.5">
                {outgoing.map((req) => {
                  const id = formatIdentity(req.toRegion, req.toGender);
                  return (
                    <div
                      key={req.id}
                      className="px-3.5 py-2.5 rounded-xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#1E2838] flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold truncate">
                        {id.flag} {id.label}
                      </span>
                      <span className="text-[#566376] dark:text-[#9AA7BA] shrink-0">
                        {isAr ? 'في انتظار الموافقة' : 'Pending'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
