const getCurrentMode = () => {

	let { hostname } = window.location;

	return hostname === import.meta.env.VITE_APP_HOST
		? 'index'
		: hostname.split('.')[0];
}

import { useAuth as useCompanyAuth } from '~/store/company/auth.js';
import { useAuth as useAdminAuth } from '~/store/admin/auth.js';

// 必须调用 getCurrentMode()：实时会话沿用这里选出的登录态，选错会拿管理员 Token 请求公司域 API。
const useAuth = getCurrentMode() === 'company'
	? useCompanyAuth
	: useAdminAuth;

export { getCurrentMode, useAuth };
