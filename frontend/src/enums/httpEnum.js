/**
 * @description: Request result set
 */
export const HttpResult = {
  SUCCESS: 200,
  ERROR: -1,
  TIMEOUT: 401,
  FORBIDDEN: 403,
  TYPE: 'success',
};

/**
 * @description:  contentType
 */
export const ContentType = {
  // json
  JSON: 'application/json;charset=UTF-8',
  // form-data qs
  FORM_URLENCODED: 'application/x-www-form-urlencoded;charset=UTF-8',
  // form-data  upload
  FORM_DATA: 'multipart/form-data;charset=UTF-8',
};
