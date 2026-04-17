// ==========================================
// KRA PAO KINGDOM - ADMIN BACKEND SCRIPT
// ==========================================
// Instructions: 
// 1. Open your existing Google Apps Script editor.
// 2. Erase the old code and paste this entire file in.
// 3. Click "Deploy" -> "New Deployment" -> Execute as "Me", Access "Anyone".
// 4. Update the GAS_URL in App.jsx if the URL changes.
// ==========================================

function getOrCreateSheet(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    if(headers) {
      sheet.appendRow(headers);
    }
  }
  return sheet;
}

function initializeSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  getOrCreateSheet(ss, 'Orders', ['Timestamp', 'OrderNumber', 'CustomerName', 'Address', 'ItemDetail', 'DiningOption', 'Price', 'TotalAmount', 'Status', 'OrderStartTime', 'CompletionTime']);
  getOrCreateSheet(ss, 'Categories', ['slug', 'name', 'nameEn', 'icon', 'isActive', 'hasPopup1', 'popup1Category', 'popup1Items', 'popup1Min', 'popup1Max', 'popup1ItemsMax', 'popup1Free', 'hasPopup2', 'popup2Category', 'popup2Items', 'popup2Min', 'popup2Max', 'popup2ItemsMax', 'popup2Free', 'hasPopup3', 'popup3Category', 'popup3Items', 'popup3Min', 'popup3Max', 'popup3ItemsMax', 'popup3Free', 'hasPopup4', 'popup4Category', 'popup4Items', 'popup4Min', 'popup4Max', 'popup4ItemsMax', 'popup4Free', 'hasPopup5', 'popup5Category', 'popup5Items', 'popup5Min', 'popup5Max', 'popup5ItemsMax', 'popup5Free', 'hasPopup6', 'popup6Category', 'popup6Items', 'popup6Min', 'popup6Max', 'popup6ItemsMax', 'popup6Free', 'hasDining']);
  getOrCreateSheet(ss, 'Menu', ['id', 'category', 'name', 'nameEn', 'description', 'descriptionEn', 'price', 'image', 'isActive', 'bundledItems']);
  getOrCreateSheet(ss, 'Promotions', ['id', 'name', 'nameEn', 'price', 'origPrice']);
}

function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'getAllData';
  
  initializeSheets();
  
  if (action === 'getAllData') {
    var data = {
      orders: getSheetDataAsObjects(ss, 'Orders'),
      categories: getSheetDataAsObjects(ss, 'Categories'),
      menu: getSheetDataAsObjects(ss, 'Menu'),
      promotions: getSheetDataAsObjects(ss, 'Promotions')
    };
    return ContentService.createTextOutput(JSON.stringify(data))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function getSheetDataAsObjects(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  
  var headers = data[0];
  var result = [];
  for (var i = 1; i < data.length; i++) {
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      var headerName = headers[j];
      if (headerName) {
         var val = data[i][j];
         if (typeof val === 'string' && (val.trim().startsWith('[') || val.trim().startsWith('{'))) {
           try { val = JSON.parse(val.trim()); } catch(e) {}
         }
         obj[headerName] = val;
      }
    }
    result.push(obj);
  }
  return result;
}

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  initializeSheets();
  
  var postData = {};
  try {
    if (e.postData.contents) {
      postData = JSON.parse(e.postData.contents);
    }
  } catch(err) {
    // attempt fallback if parsed differently
    try {
      postData = JSON.parse(e.postData.getDataAsString());
    } catch(err2) {
      return ContentService.createTextOutput(JSON.stringify({"success": false, "error": "Invalid Content"})).setMimeType(ContentService.MimeType.JSON);
    }
  }
  
  var action = postData.action || 'insertOrder';
  
  // Handle inserting new orders
  if (action === 'insertOrder') {
    var sheet = ss.getSheetByName('Orders');
    if (postData.rows && Array.isArray(postData.rows)) {
      postData.rows.forEach(function(row) {
        sheet.appendRow(row);
      });
    }
    return ContentService.createTextOutput(JSON.stringify({"success": true}))
      .setMimeType(ContentService.MimeType.JSON);
  }
  
  // Handle toggling order status
  if (action === 'updateStatus') {
    var orderNumber = postData.orderNumber;
    var orderId = postData.orderId;
    var status = postData.status;
    var completionTime = postData.completionTime || '';
    var sheet = ss.getSheetByName('Orders');
    var data = sheet.getDataRange().getValues();
    
    var updated = false;
    for (var i = 1; i < data.length; i++) {
        // Col 2 (index 1) is OrderNumber, fallback to matching whatever condition
        if (data[i][1] === orderNumber || data[i][0] == orderId || data[i][1] == orderId) {
             sheet.getRange(i + 1, 9).setValue(status); // Status is col 9
             
             // Check if CompletionTime exists in headers, normally Col 11
             if (status.toLowerCase() === 'completed' && completionTime) {
                 sheet.getRange(i + 1, 11).setValue(completionTime); 
             }
             updated = true;
        }
    }
    
    return ContentService.createTextOutput(JSON.stringify({"success": updated}))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // Admin endpoints: Upload Image to Google Drive
  if (action === 'uploadImage') {
    try {
      var folderId = "11aWwDOmZO_mijABBSJjpm-0pHuhLvyYp";
      var folder = DriveApp.getFolderById(folderId);
      
      var data = Utilities.base64Decode(postData.base64);
      var blob = Utilities.newBlob(data, postData.mimeType, postData.filename);
      var file = folder.createFile(blob);
      
      // Make it public
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      
      var publicUrl = 'https://drive.google.com/uc?export=view&id=' + file.getId();
      return ContentService.createTextOutput(JSON.stringify({"success": true, "url": publicUrl}))
        .setMimeType(ContentService.MimeType.JSON);
    } catch(e) {
      return ContentService.createTextOutput(JSON.stringify({"success": false, "error": e.toString()}))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }
  
  // Admin endpoints: Upsert Single Menu Item
  if (action === 'upsertMenu') {
    var sheet = ss.getSheetByName('Menu');
    var item = postData.item;
    if (!item || !item.id) return ContentService.createTextOutput(JSON.stringify({"success": false})).setMimeType(ContentService.MimeType.JSON);
    
    var data = sheet.getDataRange().getValues();
    var foundIndex = -1;
    for (var i = 1; i < data.length; i++) {
       if (data[i][0] == item.id) {
           foundIndex = i + 1;
           break;
       }
    }
    var rowData = [
        item.id, 
        item.category || 'food', 
        item.name || '', 
        item.nameEn || '', 
        item.description || '', 
        item.descriptionEn || '', 
        item.price || 0, 
        item.image || '',
        item.isActive !== false ? true : false,
        item.bundledItems ? JSON.stringify(item.bundledItems) : '[]'
    ];
    if (foundIndex !== -1) {
       sheet.getRange(foundIndex, 1, 1, rowData.length).setValues([rowData]);
    } else {
       sheet.appendRow(rowData);
    }
    return ContentService.createTextOutput(JSON.stringify({"success": true})).setMimeType(ContentService.MimeType.JSON);
  }

  // Admin endpoints: Delete Single Menu Item
  if (action === 'deleteMenu') {
    var sheet = ss.getSheetByName('Menu');
    var id = postData.id;
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
       if (data[i][0] == id) {
           sheet.deleteRow(i + 1);
           return ContentService.createTextOutput(JSON.stringify({"success": true})).setMimeType(ContentService.MimeType.JSON);
       }
    }
    return ContentService.createTextOutput(JSON.stringify({"success": false, "error": "Not found"})).setMimeType(ContentService.MimeType.JSON);
  }

  // Admin endpoints: Save Menu completely
  if (action === 'saveMenu') {
    var sheet = ss.getSheetByName('Menu');
    sheet.clearContents();
    sheet.appendRow(['id', 'category', 'name', 'nameEn', 'description', 'descriptionEn', 'price', 'image', 'isActive', 'bundledItems']);
    
    var items = postData.items || [];
    items.forEach(function(item) {
      sheet.appendRow([
        item.id || Date.now(), 
        item.category || 'food', 
        item.name || '', 
        item.nameEn || '', 
        item.description || '', 
        item.descriptionEn || '', 
        item.price || 0, 
        item.image || '',
        item.isActive !== false ? true : false,
        item.bundledItems ? JSON.stringify(item.bundledItems) : '[]'
      ]);
    });
    return ContentService.createTextOutput(JSON.stringify({"success": true}))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // Admin endpoints: Upsert Single Promotion
  if (action === 'upsertPromotion') {
    var sheet = ss.getSheetByName('Promotions');
    var promo = postData.item;
    if (!promo || !promo.id) return ContentService.createTextOutput(JSON.stringify({"success": false})).setMimeType(ContentService.MimeType.JSON);
    
    var data = sheet.getDataRange().getValues();
    var foundIndex = -1;
    for (var i = 1; i < data.length; i++) {
       if (data[i][0] == promo.id) {
           foundIndex = i + 1;
           break;
       }
    }
    
    var rowData = [
        promo.id, 
        promo.name || '', 
        promo.nameEn || '', 
        promo.price || 0, 
        promo.origPrice || ''
    ];
    
    if (foundIndex !== -1) {
       sheet.getRange(foundIndex, 1, 1, rowData.length).setValues([rowData]);
    } else {
       sheet.appendRow(rowData);
    }
    return ContentService.createTextOutput(JSON.stringify({"success": true})).setMimeType(ContentService.MimeType.JSON);
  }

  // Admin endpoints: Delete Single Promotion
  if (action === 'deletePromotion') {
    var sheet = ss.getSheetByName('Promotions');
    var id = postData.id;
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
       if (data[i][0] == id) {
           sheet.deleteRow(i + 1);
           return ContentService.createTextOutput(JSON.stringify({"success": true})).setMimeType(ContentService.MimeType.JSON);
       }
    }
    return ContentService.createTextOutput(JSON.stringify({"success": false})).setMimeType(ContentService.MimeType.JSON);
  }

  // Admin endpoints: Save Promotions completely
  if (action === 'savePromotions') {
    var sheet = ss.getSheetByName('Promotions');
    sheet.clearContents();
    sheet.appendRow(['id', 'name', 'nameEn', 'price', 'origPrice']);
    
    var promos = postData.promotions || [];
    promos.forEach(function(promo) {
      sheet.appendRow([
        promo.id || Date.now(), 
        promo.name || '', 
        promo.nameEn || '', 
        promo.price || 0, 
        promo.origPrice || ''
      ]);
    });
    return ContentService.createTextOutput(JSON.stringify({"success": true}))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // Admin endpoints: Upsert Single Category
  if (action === 'upsertCategory') {
    var sheet = ss.getSheetByName('Categories');
    var c = postData.item;
    if (!c || !c.slug) return ContentService.createTextOutput(JSON.stringify({"success": false})).setMimeType(ContentService.MimeType.JSON);
    
    var data = sheet.getDataRange().getValues();
    var foundIndex = -1;
    for (var i = 1; i < data.length; i++) {
       if (data[i][0] == c.slug) {
           foundIndex = i + 1;
           break;
       }
    }
    
    var rowData = [
        c.slug, 
        c.name || '', 
        c.nameEn || '', 
        c.icon || '📌',
        c.isActive !== false ? true : false,
        c.hasPopup1 !== false ? true : false,
        c.popup1Category || '',
        c.popup1Items ? JSON.stringify(c.popup1Items) : '[]',
        c.popup1Min || 0,
        c.popup1Max || 0,
        c.popup1ItemsMax ? JSON.stringify(c.popup1ItemsMax) : '{}',
        c.popup1Free === true ? true : false,
        c.hasPopup2 === true ? true : false,
        c.popup2Category || '',
        c.popup2Items ? JSON.stringify(c.popup2Items) : '[]',
        c.popup2Min || 0,
        c.popup2Max || 0,
        c.popup2ItemsMax ? JSON.stringify(c.popup2ItemsMax) : '{}',
        c.popup2Free === true ? true : false,
        c.hasPopup3 === true ? true : false,
        c.popup3Category || '',
        c.popup3Items ? JSON.stringify(c.popup3Items) : '[]',
        c.popup3Min || 0,
        c.popup3Max || 0,
        c.popup3ItemsMax ? JSON.stringify(c.popup3ItemsMax) : '{}',
        c.popup3Free === true ? true : false,
        c.hasPopup4 === true ? true : false,
        c.popup4Category || '',
        c.popup4Items ? JSON.stringify(c.popup4Items) : '[]',
        c.popup4Min || 0,
        c.popup4Max || 0,
        c.popup4ItemsMax ? JSON.stringify(c.popup4ItemsMax) : '{}',
        c.popup4Free === true ? true : false,
        c.hasPopup5 === true ? true : false,
        c.popup5Category || '',
        c.popup5Items ? JSON.stringify(c.popup5Items) : '[]',
        c.popup5Min || 0,
        c.popup5Max || 0,
        c.popup5ItemsMax ? JSON.stringify(c.popup5ItemsMax) : '{}',
        c.popup5Free === true ? true : false,
        c.hasPopup6 === true ? true : false,
        c.popup6Category || '',
        c.popup6Items ? JSON.stringify(c.popup6Items) : '[]',
        c.popup6Min || 0,
        c.popup6Max || 0,
        c.popup6ItemsMax ? JSON.stringify(c.popup6ItemsMax) : '{}',
        c.popup6Free === true ? true : false,
        c.hasDining !== false ? true : false
    ];
    
    if (foundIndex !== -1) {
       sheet.getRange(foundIndex, 1, 1, rowData.length).setValues([rowData]);
    } else {
       sheet.appendRow(rowData);
    }
    return ContentService.createTextOutput(JSON.stringify({"success": true})).setMimeType(ContentService.MimeType.JSON);
  }

  // Admin endpoints: Delete Single Category
  if (action === 'deleteCategory') {
    var sheet = ss.getSheetByName('Categories');
    var slug = postData.slug;
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
       if (data[i][0] == slug) {
           sheet.deleteRow(i + 1);
           return ContentService.createTextOutput(JSON.stringify({"success": true})).setMimeType(ContentService.MimeType.JSON);
       }
    }
    return ContentService.createTextOutput(JSON.stringify({"success": false})).setMimeType(ContentService.MimeType.JSON);
  }

  // Admin endpoints: Save Categories completely
  if (action === 'saveCategories') {
    var sheet = ss.getSheetByName('Categories');
    sheet.clearContents();
    sheet.appendRow(['slug', 'name', 'nameEn', 'icon', 'isActive', 'hasPopup1', 'popup1Category', 'popup1Items', 'popup1Min', 'popup1Max', 'popup1ItemsMax', 'popup1Free', 'hasPopup2', 'popup2Category', 'popup2Items', 'popup2Min', 'popup2Max', 'popup2ItemsMax', 'popup2Free', 'hasPopup3', 'popup3Category', 'popup3Items', 'popup3Min', 'popup3Max', 'popup3ItemsMax', 'popup3Free', 'hasPopup4', 'popup4Category', 'popup4Items', 'popup4Min', 'popup4Max', 'popup4ItemsMax', 'popup4Free', 'hasPopup5', 'popup5Category', 'popup5Items', 'popup5Min', 'popup5Max', 'popup5ItemsMax', 'popup5Free', 'hasPopup6', 'popup6Category', 'popup6Items', 'popup6Min', 'popup6Max', 'popup6ItemsMax', 'popup6Free', 'hasDining']);
    
    var cats = postData.categories || [];
    cats.forEach(function(c) {
      sheet.appendRow([
        c.slug || Date.now().toString(), 
        c.name || '', 
        c.nameEn || '', 
        c.icon || '📌',
        c.isActive !== false ? true : false,
        c.hasPopup1 !== false ? true : false,
        c.popup1Category || '',
        c.popup1Items ? JSON.stringify(c.popup1Items) : '[]',
        c.popup1Min || 0,
        c.popup1Max || 0,
        c.popup1ItemsMax ? JSON.stringify(c.popup1ItemsMax) : '{}',
        c.popup1Free === true ? true : false,
        c.hasPopup2 === true ? true : false,
        c.popup2Category || '',
        c.popup2Items ? JSON.stringify(c.popup2Items) : '[]',
        c.popup2Min || 0,
        c.popup2Max || 0,
        c.popup2ItemsMax ? JSON.stringify(c.popup2ItemsMax) : '{}',
        c.popup2Free === true ? true : false,
        c.hasPopup3 === true ? true : false,
        c.popup3Category || '',
        c.popup3Items ? JSON.stringify(c.popup3Items) : '[]',
        c.popup3Min || 0,
        c.popup3Max || 0,
        c.popup3ItemsMax ? JSON.stringify(c.popup3ItemsMax) : '{}',
        c.popup3Free === true ? true : false,
        c.hasPopup4 === true ? true : false,
        c.popup4Category || '',
        c.popup4Items ? JSON.stringify(c.popup4Items) : '[]',
        c.popup4Min || 0,
        c.popup4Max || 0,
        c.popup4ItemsMax ? JSON.stringify(c.popup4ItemsMax) : '{}',
        c.popup4Free === true ? true : false,
        c.hasPopup5 === true ? true : false,
        c.popup5Category || '',
        c.popup5Items ? JSON.stringify(c.popup5Items) : '[]',
        c.popup5Min || 0,
        c.popup5Max || 0,
        c.popup5ItemsMax ? JSON.stringify(c.popup5ItemsMax) : '{}',
        c.popup5Free === true ? true : false,
        c.hasPopup6 === true ? true : false,
        c.popup6Category || '',
        c.popup6Items ? JSON.stringify(c.popup6Items) : '[]',
        c.popup6Min || 0,
        c.popup6Max || 0,
        c.popup6ItemsMax ? JSON.stringify(c.popup6ItemsMax) : '{}',
        c.popup6Free === true ? true : false,
        c.hasDining !== false ? true : false
      ]);
    });
    return ContentService.createTextOutput(JSON.stringify({"success": true}))
      .setMimeType(ContentService.MimeType.JSON);
  }
  
  return ContentService.createTextOutput(JSON.stringify({"success": false, "error": "Unknown action"}))
      .setMimeType(ContentService.MimeType.JSON);
}
