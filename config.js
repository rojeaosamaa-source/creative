// الصق هنا إعدادات مشروع Firebase (الخطوات في ملف README).
// طول ما apiKey فاضي السيستم بيشتغل "وضع تجربة" والبيانات بتفضل على الجهاز بس.
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

// true = رفع الملفات مباشرة (محتاج Firebase Storage وخطة Blaze).
// false = الرفع بلينك جوجل درايف بس (مجاني).
export const FILE_UPLOAD = false;
