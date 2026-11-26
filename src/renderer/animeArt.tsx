import React from 'react';
export { ManagerPortrait, PlayerAvatar, CampusLook } from './playerPortraits';

export const ScenicBaseballBg: React.FC<{ variant?: 'spring' | 'sunset' }> = ({
  variant = 'spring',
}) => (
  <img
    className={`scenic-ballpark scenic-ballpark--${variant}`}
    src={`${import.meta.env.BASE_URL}assets/manga/ballpark-${variant}.webp`}
    alt=""
    draggable={false}
  />
);
