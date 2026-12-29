module.exports = (...roles) => (req, res, next) => {
  if (roles.includes(req.session.user?.role)) return next();
  res.status(401).json({ message: 'Log in with the right account' });
};