const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const authService = require('../services/auth.service');

const login = asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  const result = await authService.login(username.trim(), password);

  return sendSuccess(res, {
    message: 'Login successful',
    data: result,
  });
});

const getMe = asyncHandler(async (req, res) => {
  const profile = await authService.getProfile(req.user.user_id);

  return sendSuccess(res, {
    message: 'Profile retrieved successfully',
    data: profile,
  });
});

module.exports = {
  login,
  getMe,
};
