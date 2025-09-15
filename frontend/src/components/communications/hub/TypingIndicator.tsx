// 🟢 WORKING: Typing indicator component for real-time messaging

import React from 'react';
import { Box, Typography, Avatar, keyframes } from '@mui/material';

const dotBounce = keyframes`
  0%, 60%, 100% {
    transform: translateY(0);
  }
  30% {
    transform: translateY(-10px);
  }
`;

interface TypingIndicatorProps {
  users: string[];
  maxVisible?: number;
}

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({
  users,
  maxVisible = 3,
}) => {
  if (users.length === 0) return null;

  const visibleUsers = users.slice(0, maxVisible);
  const hiddenCount = users.length - maxVisible;

  const getTypingText = () => {
    if (users.length === 1) {
      return `${visibleUsers[0]} is typing...`;
    } else if (users.length === 2) {
      return `${visibleUsers[0]} and ${visibleUsers[1]} are typing...`;
    } else if (users.length <= maxVisible) {
      const lastUser = visibleUsers.pop();
      return `${visibleUsers.join(', ')}, and ${lastUser} are typing...`;
    } else {
      return `${visibleUsers.join(', ')} and ${hiddenCount} others are typing...`;
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        px: 2,
        py: 1,
        gap: 1,
      }}
    >
      <Avatar sx={{ width: 24, height: 24, bgcolor: 'grey.400' }}>
        <Typography variant="caption">...</Typography>
      </Avatar>
      
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontStyle: 'italic' }}
        >
          {getTypingText()}
        </Typography>
        
        {/* Animated dots */}
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {[0, 1, 2].map((index) => (
            <Box
              key={index}
              sx={{
                width: 4,
                height: 4,
                borderRadius: '50%',
                bgcolor: 'grey.400',
                animation: `${dotBounce} 1.4s infinite`,
                animationDelay: `${index * 0.2}s`,
              }}
            />
          ))}
        </Box>
      </Box>
    </Box>
  );
};

export default TypingIndicator;