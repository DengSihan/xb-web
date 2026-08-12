const getCurrentMode = () => {

	let { hostname } = window.location;

	return hostname === import.meta.env.VITE_APP_HOST
		? 'index'
		: hostname.split('.')[0];
}

import { useAuth as useCompanyAuth } from '~/store/company/auth.js';
import { useAuth as useAdminAuth } from '~/store/admin/auth.js';

// 延迟到调用时再选择 Store，避免 mode -> store -> axios -> mode 的循环依赖
// 在生产构建中提前读取尚未初始化的 Store。
const useAuth = () => {
	const useStore = getCurrentMode() === 'company'
		? useCompanyAuth
		: useAdminAuth;

	return useStore();
};

export { getCurrentMode, useAuth };
