import { ref, computed } from 'vue';
import { cloneDeep } from 'lodash';

const setObjectAttrValueAsEmptyArray = (obj = {}) => {
	
	let result = {};

	Object.keys(obj).forEach(key => {
		if (
			!!obj[key]
			&& !Array.isArray(obj[key])
			&& typeof obj[key] === 'object'
		) {
			result[key] = setObjectAttrValueAsEmptyArray(obj[key]);
		}
		else {
			result[key] = [];
		}
	});

	return result;
}

export const useForm = formData => {

	let form = ref(
				cloneDeep(formData)
			),
		errors = ref(
			setObjectAttrValueAsEmptyArray(
				cloneDeep(formData)
			)
		),
		loading = ref(false);

	let handleFormErrors = err => {

		const validation = err.response?.data?.errors ?? {};
		Object.keys(validation).forEach(key => {
			errors.value[key] = validation[key];
		});
	};
	
	let clearFormErrors = () => {

		Object.keys(errors.value).forEach(key => {
			errors.value[key] = [];
		});
	};

	let reset = () => {
		form.value = cloneDeep(formData);
		clearFormErrors();
	};

	return {
		loading,
		form,
		errors,
		handleFormErrors,
		clearFormErrors,
		reset,
	};
}
