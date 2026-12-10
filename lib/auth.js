const jwt = require('jsonwebtoken');

// Возвращает payload токена или null, если авторизация не пройдена.
// Используется serverless-функциями из api/ (файл лежит вне api/, чтобы не стать публичным эндпоинтом).
module.exports = function verifyToken(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) return null;

  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return null;
  }
};
