string standalone.pan_nsdl(String loan_id)
{
epochSeconds = (zoho.currenttime.toLong() / 1000).toLong();
loanapp = zoho.crm.getRecordById("Accounts",loan_id);
pan_number = loanapp.get("Entity_PAN");
dob = ifnull(loanapp.get("Date_of_Birth"),"");
info dob;
loantype = ifnull(loanapp.get("Loan_Product_Type"),"");
constitution = ifnull(loanapp.get("Constitution_Type"),"");
fullname = (ifnull(loanapp.get("Lead_First_Name"),"") + " " + ifnull(loanapp.get("Lead_Middle_Name"),"") + " " + ifnull(loanapp.get("Lead_Last_Name"),"")).trim().replaceAll(" +"," ");
info fullname;
header_data = Map();
header_data.put("X-Origin","*.chola.murugappa.com");
header_data.put("X-Authorization","9faahXdFAifuX+WvbtfNlRQqw6PZuaE6fpW0LA5hKI0FTEqD6OVILUXJD4GKGT9c35mVuIfIjN/9pL7u21rxHjFoi4I07ZfStUQie+0MD2foy0wiCwxewtRVtWjSNoe8");
header_data.put("X-Forwarded-For","10.9.100.110");
header_data.put("Authorization",standalone.get_api_token("pan_nsdl"));
// header_data.put("Authorization","Bearer eyJ4NXQiOiJOMkpqTWpOaU0yRXhZalJrTnpaalptWTFZVEF4Tm1GbE5qZzRPV1UxWVdRMll6YzFObVk1TlEiLCJraWQiOiJNREpsTmpJeE4yRTFPR1psT0dWbU1HUXhPVEZsTXpCbU5tRmpaalEwWTJZd09HWTBOMkkwWXpFNFl6WmpOalJoWW1SbU1tUTBPRGRpTkRoak1HRXdNQV9SUzI1NiIsImFsZyI6IlJTMjU2In0.eyJzdWIiOiJhcGltYW5hZ2VyIiwiYXV0IjoiQVBQTElDQVRJT04iLCJhdWQiOiJGeXJtbGZpZjl4ZzlGUjdYVlV5QjY0RmswbGdhIiwibmJmIjoxNzc3Mjk1MjgxLCJhenAiOiJGeXJtbGZpZjl4ZzlGUjdYVlV5QjY0RmswbGdhIiwic2NvcGUiOiJkZWZhdWx0IiwiaXNzIjoiaHR0cHM6XC9cL2xhcGkuY2hvbGEubXVydWdhcHBhLmNvbTo0NDNcL29hdXRoMlwvdG9rZW4iLCJleHAiOjE4MDg4NTI4ODEsImlhdCI6MTc3NzI5NTI4MSwianRpIjoiYWQ0MGI0OGItMTQ1My00MWIwLTg0NTEtMWI2ZmZjNjZhZTVkIn0.Gtc1fvwWzguUQl-40W8hH2gAgzfZwOgZUgHcCgcpTPyn8oTup6jt1gLuEKOxVLg1xkKGvbkWbzR-TC1GYAkatRq6lx7GIW3013jCbtS4kB2XIEtr12q9mjKDWTnascMylYHKbsFZarVnidxRG0FlGnn_Mf_OyNWtbQCDC-nMqtTKvo0TKQ8l9HVTc5o450t7aax1ikC7VLWFFuKsdtZ5BCMfxyX5dtMJ9jdOIcy96yF_n0zvaouBQ7IIpLcPXFyJL9Ynkl4UFneSgYES9bLJpVte2rpk1uF0oRp0s__vP58KhC6JB03jNGsg5Kl150bCN3COM4JFrDG-40zk9_QBUA");
// 
apifalied = "";
error_msg = "";
error_code = "";
pan_status = "";
seeding_status = "";
name_match = "";
dob_match = "";
try 
{
	if(dob == "")
	{
		apifalied = "apifailed";
		error_msg = "DOB missing - NSDL not called";
	}
	else
	{
		details = Map();
		details.put("vertical","cseltrad");
		details.put("sourceSystem","csellos");
		details.put("reference_id",epochSeconds.toString());
		innerMap = Map();
		innerMap.put("pan",pan_number);
		innerMap.put("name",fullname);
		innerMap.put("fathername","");
		innerMap.put("dob",dob.toDate("yyyy-MM-dd").toString("dd/MM/yyyy"));
		details.put("data",innerMap);
		info details.toString();
		url = "https://" + zoho.crm.getOrgVariable("Local_Onprem_WSO2") + ".chola.murugappa.com/kycalternateapi/1.0.0/api/kyc/cseltrad/csellos/nsdl_pan_verification";
		response_front = invokeurl
		[
			url :url
			type :POST
			parameters:details.toString()
			headers:header_data
			content-type:"application/json"
		];
		info "Res - " + response_front;
		if(response_front.get("status").toString() == "200" && response_front.get("response").get("status") == true)
		{
			out = response_front.get("response").get("data").get("data").get("outputData").get(0);
			pan_status = ifnull(out.get("pan_status"),"");
			seeding_status = ifnull(out.get("seeding_status"),"");
			name_match = ifnull(out.get("name"),"");
			dob_match = ifnull(out.get("dob"),"");
			info pan_status;
			info seeding_status;
			// CHECK  
			if(pan_status != "E")
			{
				apifalied = "apifailed";
				error_code = "PAN_INVALID";
				error_msg = "PAN not valid in NSDL (pan_status=" + pan_status + ")";
			}
			else if(name_match != "Y")
			{
				apifalied = "apifailed";
				error_code = "NAME_MISMATCH";
				error_msg = "NSDL name mismatch (name=" + name_match + ")";
			}
			else if(seeding_status != "Y")
			{
				apifalied = "apifailed";
				error_code = "PAN_NOT_LINKED";
				error_msg = "NSDL PAN NOT LINKED  (seeding status=" + seeding_status + ")";
			}
		}
		else
		{
			apifalied = "apifailed";
			error_code = "API_FAILED";
			error_msg = "NSDL API Failed: " + ifnull(response_front.get("response").get("statusMsg"),"no response");
		}
	}
}
catch (e)
{
	apifalied = "apifailed";
	error_code = "EXCEPTION";
	error_msg = "NSDL exception: " + e;
}
info error_msg;
aadhaarMatch = null;
oldAddr = "";
aadlink = false;
gender = "";
if(seeding_status == "Y")
{
	aadlink = true;
}
responce_body = {"api_name":"PAN_API","result":{"aadhaarLinked":aadlink,"aadhaarMatch":aadhaarMatch,"aadhaarMatchInfo":"","address":oldAddr,"dob":dob,"emailId":null,"firstName":loanapp.get("Lead_First_Name"),"gender":gender,"isDirector":false,"isSalaried":null,"isSoleProp":false,"issueDate":null,"lastName":ifnull(loanapp.get("Lead_Last_Name"),""),"middleName":ifnull(loanapp.get("Lead_Middle_Name"),""),"mobileNo":"","name":fullname,"pan":pan_number,"profileMatch":List(),"status":pan_status}};
execution_status = "executed";
if(apifalied == "apifailed")
{
	execution_status = "failed";
	responce_body = {"error":error_msg};
}
resultMap = {"data":{"result":responce_body.get("result"),"nsdl":response_front,"execution_path":{{"request":{},"api_name":"PAN_API","time_taken":7765,"response":{"response_headers":{},"response_body":responce_body.toString(),"response_time":1796210976256,"status":200}}},"statusCode":102,"error_code":error_code,"execution_status":execution_status}};
return resultMap;
}

///this dymanic fuction in uat 
string standalone.pan_nsdl(String record_id,String module_name)
{
epochSeconds = (zoho.currenttime.toLong() / 1000).toLong();
rec = zoho.crm.getRecordById(module_name,record_id.toLong());
if(module_name == "Accounts")
{
	Constitution = ifnull(rec.get("Constitution_Type"),"");
	if(Constitution != null && Constitution != "" && Constitution != "Sole Proprietor")
	{
		pan_number = ifnull(rec.get("Entity_PAN"),"");
		dob = ifnull(rec.get("Date_of_Incorporation_Inception"),"");
		fullname = ifnull(rec.get("Entity_Name"),"");
	}
	else
	{
		pan_number = ifnull(rec.get("Entity_PAN"),"");
		dob = ifnull(rec.get("Date_of_Birth"),"");
		first_name = ifnull(rec.get("Lead_First_Name"),"");
		middle_name = ifnull(rec.get("Lead_Middle_Name"),"");
		last_name = ifnull(rec.get("Lead_Last_Name"),"");
		fullname = (first_name + " " + middle_name + " " + last_name).trim().replaceAll(" +"," ");
	}
}
else
{
	pan_number = ifnull(rec.get("Co_App_PAN_No"),"");
	dob = ifnull(rec.get("Co_App_Date_of_Birth"),"");
	first_name = ifnull(rec.get("Co_Applicant_First_Name"),"");
	middle_name = ifnull(rec.get("Co_Applicant_Middle_Name"),"");
	last_name = ifnull(rec.get("Co_Applicant_Last_Name"),"");
	fullname = (first_name + " " + middle_name + " " + last_name).trim().replaceAll(" +"," ");
}
info module_name;
info pan_number;
info fullname;
info dob;
header_data = Map();
header_data.put("X-Origin","*.chola.murugappa.com");
header_data.put("X-Authorization","9faahXdFAifuX+WvbtfNlRQqw6PZuaE6fpW0LA5hKI0FTEqD6OVILUXJD4GKGT9c35mVuIfIjN/9pL7u21rxHjFoi4I07ZfStUQie+0MD2foy0wiCwxewtRVtWjSNoe8");
header_data.put("X-Forwarded-For","10.9.100.110");
//header_data.put("Authorization",standalone.get_api_token("pan_nsdl"));
header_data.put("Authorization","Bearer eyJ4NXQiOiJOMkpqTWpOaU0yRXhZalJrTnpaalptWTFZVEF4Tm1GbE5qZzRPV1UxWVdRMll6YzFObVk1TlEiLCJraWQiOiJNREpsTmpJeE4yRTFPR1psT0dWbU1HUXhPVEZsTXpCbU5tRmpaalEwWTJZd09HWTBOMkkwWXpFNFl6WmpOalJoWW1SbU1tUTBPRGRpTkRoak1HRXdNQV9SUzI1NiIsImFsZyI6IlJTMjU2In0.eyJzdWIiOiJhcGltYW5hZ2VyIiwiYXV0IjoiQVBQTElDQVRJT04iLCJhdWQiOiJGeXJtbGZpZjl4ZzlGUjdYVlV5QjY0RmswbGdhIiwibmJmIjoxNzc3Mjk1MjgxLCJhenAiOiJGeXJtbGZpZjl4ZzlGUjdYVlV5QjY0RmswbGdhIiwic2NvcGUiOiJkZWZhdWx0IiwiaXNzIjoiaHR0cHM6XC9cL2xhcGkuY2hvbGEubXVydWdhcHBhLmNvbTo0NDNcL29hdXRoMlwvdG9rZW4iLCJleHAiOjE4MDg4NTI4ODEsImlhdCI6MTc3NzI5NTI4MSwianRpIjoiYWQ0MGI0OGItMTQ1My00MWIwLTg0NTEtMWI2ZmZjNjZhZTVkIn0.Gtc1fvwWzguUQl-40W8hH2gAgzfZwOgZUgHcCgcpTPyn8oTup6jt1gLuEKOxVLg1xkKGvbkWbzR-TC1GYAkatRq6lx7GIW3013jCbtS4kB2XIEtr12q9mjKDWTnascMylYHKbsFZarVnidxRG0FlGnn_Mf_OyNWtbQCDC-nMqtTKvo0TKQ8l9HVTc5o450t7aax1ikC7VLWFFuKsdtZ5BCMfxyX5dtMJ9jdOIcy96yF_n0zvaouBQ7IIpLcPXFyJL9Ynkl4UFneSgYES9bLJpVte2rpk1uF0oRp0s__vP58KhC6JB03jNGsg5Kl150bCN3COM4JFrDG-40zk9_QBUA");
// 
apifalied = "";
error_msg = "";
error_code = "";
pan_status = "";
seeding_status = "";
name_match = "";
dob_match = "";
try 
{
	if(pan_number == "" || fullname == "" || dob.toString() == "")
	{
		apifalied = "apifailed";
		error_code = "DOB_MISSING";
		error_msg = "PAN/Name/DOB missing";
	}
	else
	{
		details = Map();
		details.put("vertical","cseltrad");
		details.put("sourceSystem","csellos");
		details.put("reference_id",epochSeconds.toString());
		innerMap = Map();
		innerMap.put("pan",pan_number);
		innerMap.put("name",fullname);
		innerMap.put("fathername","");
		innerMap.put("dob",dob.toDate("yyyy-MM-dd").toString("dd/MM/yyyy"));
		details.put("data",innerMap);
		info details.toString();
		//url = "https://" + zoho.crm.getOrgVariable("Local_Onprem_WSO2") + ".chola.murugappa.com/kycalternateapi/1.0.0/api/kyc/cseltrad/csellos/nsdl_pan_verification";
		url = "https://lapig.chola.murugappa.com/kycalternateapi/1.0.0/api/kyc/cseltrad/csellos/nsdl_pan_verification";
		response_front = invokeurl
		[
			url :url
			type :POST
			parameters:details.toString()
			headers:header_data
			content-type:"application/json"
		];
		info "Res - " + response_front;
		if(response_front.get("status").toString() == "200" && response_front.get("response").get("status") == true)
		{
			out = response_front.get("response").get("data").get("data").get("outputData").get(0);
			pan_status = ifnull(out.get("pan_status"),"");
			seeding_status = ifnull(out.get("seeding_status"),"");
			name_match = ifnull(out.get("name"),"");
			dob_match = ifnull(out.get("dob"),"");
			info pan_status;
			info seeding_status;
			// CHECK  
			if(pan_status != "E")
			{
				apifalied = "apifailed";
				error_code = "PAN_INVALID";
				error_msg = "PAN not valid in NSDL (pan_status=" + pan_status + ")";
			}
			else if(name_match != "Y")
			{
				apifalied = "apifailed";
				error_code = "NAME_MISMATCH";
				error_msg = "NSDL name mismatch (name=" + name_match + ")";
			}
			else if(seeding_status != "Y")
			{
				if(Constitution == null && Constitution == "" || Constitution == "Sole Proprietor")
				{
					apifalied = "apifailed";
					error_code = "PAN_NOT_LINKED";
					error_msg = "NSDL PAN NOT LINKED  (seeding status=" + seeding_status + ")";
				}
			}
		}
		else
		{
			apifalied = "apifailed";
			error_code = "API_FAILED";
			error_msg = "NSDL API Failed: " + ifnull(response_front.get("response").get("statusMsg"),"no response");
		}
	}
}
catch (e)
{
	apifalied = "apifailed";
	error_code = "EXCEPTION";
	error_msg = "NSDL exception: " + e;
}
info error_msg;
aadlink = false;
if(seeding_status == "Y")
{
	aadlink = true;
}
responce_body = "";
if(Constitution == null && Constitution == "" || Constitution == "Sole Proprietor")
{
	responce_body = {"api_name":"PAN_API","result":{"aadhaarLinked":aadlink,"aadhaarMatch":null,"aadhaarMatchInfo":"","address":"","dob":dob,"emailId":null,"firstName":first_name,"gender":"","isDirector":false,"isSalaried":null,"isSoleProp":false,"issueDate":null,"lastName":last_name,"middleName":middle_name,"mobileNo":"","name":fullname,"pan":pan_number,"profileMatch":List(),"status":pan_status}};
}
else
{
	fullname = ifnull(rec.get("Entity_Name"),"");
	responce_body = {"api_name":"PAN_API","result":{"aadhaarLinked":true,"aadhaarMatch":true,"aadhaarMatchInfo":"","address":"","dob":dob,"emailId":null,"firstName":first_name,"gender":"","isDirector":false,"isSalaried":null,"isSoleProp":false,"issueDate":null,"lastName":last_name,"middleName":middle_name,"mobileNo":"","name":fullname,"pan":pan_number,"profileMatch":List(),"status":pan_status}};
}
execution_status = "executed";
if(apifalied == "apifailed")
{
	execution_status = "failed";
	responce_body = {"error":error_msg};
}
resultMap = {"data":{"result":responce_body.get("result"),"nsdl":response_front,"execution_path":{{"request":{},"api_name":"PAN_API","time_taken":7765,"response":{"response_headers":{},"response_body":responce_body.toString(),"response_time":1796210976256,"status":200}}},"statusCode":102,"error_code":error_code,"execution_status":execution_status}};
return resultMap;
}
                                                                                                  

                                                                                                  

/// contact only (co-applicant) NSDL PAN check
string standalone.pan_nsdl_contact(String contact_id)
{
epochSeconds = (zoho.currenttime.toLong() / 1000).toLong();
rec = zoho.crm.getRecordById("Contacts",contact_id.toLong());
// Co-applicant details
pan_number = ifnull(rec.get("Co_App_PAN_No"),"");
dob = ifnull(rec.get("Co_App_Date_of_Birth"),"");
first_name = ifnull(rec.get("Co_Applicant_First_Name"),"");
middle_name = ifnull(rec.get("Co_Applicant_Middle_Name"),"");
last_name = ifnull(rec.get("Co_Applicant_Last_Name"),"");
fullname = (first_name + " " + middle_name + " " + last_name).trim().replaceAll(" +"," ");
info pan_number;
info fullname;
info dob;
header_data = Map();
header_data.put("X-Origin","*.chola.murugappa.com");
header_data.put("X-Authorization","9faahXdFAifuX+WvbtfNlRQqw6PZuaE6fpW0LA5hKI0FTEqD6OVILUXJD4GKGT9c35mVuIfIjN/9pL7u21rxHjFoi4I07ZfStUQie+0MD2foy0wiCwxewtRVtWjSNoe8");
header_data.put("X-Forwarded-For","10.9.100.110");
header_data.put("Authorization",standalone.get_api_token("pan_nsdl"));
apifalied = "";
error_msg = "";
error_code = "";
pan_status = "";
seeding_status = "";
name_match = "";
dob_match = "";
response_front = Map();
try 
{
	if(pan_number == "" || fullname == "" || dob.toString() == "")
	{
		apifalied = "apifailed";
		error_code = "DOB_MISSING";
		error_msg = "PAN/Name/DOB missing";
	}
	else
	{
		details = Map();
		details.put("vertical","cseltrad");
		details.put("sourceSystem","csellos");
		details.put("reference_id",epochSeconds.toString());
		innerMap = Map();
		innerMap.put("pan",pan_number);
		innerMap.put("name",fullname);
		innerMap.put("fathername","");
		innerMap.put("dob",dob.toDate("yyyy-MM-dd").toString("dd/MM/yyyy"));
		details.put("data",innerMap);
		info details.toString();
		//url = "https://" + zoho.crm.getOrgVariable("Local_Onprem_WSO2") + ".chola.murugappa.com/kycalternateapi/1.0.0/api/kyc/cseltrad/csellos/nsdl_pan_verification";
		url = "https://lapig.chola.murugappa.com/kycalternateapi/1.0.0/api/kyc/cseltrad/csellos/nsdl_pan_verification";
		response_front = invokeurl
		[
			url :url
			type :POST
			parameters:details.toString()
			headers:header_data
			content-type:"application/json"
		];
		info "Res - " + response_front;
		if(response_front.get("status").toString() == "200" && response_front.get("response").get("status") == true)
		{
			out = response_front.get("response").get("data").get("data").get("outputData").get(0);
			pan_status = ifnull(out.get("pan_status"),"");
			seeding_status = ifnull(out.get("seeding_status"),"");
			name_match = ifnull(out.get("name"),"");
			dob_match = ifnull(out.get("dob"),"");
			info pan_status;
			info seeding_status;
			// Co-applicant is an individual, so all three checks apply
			if(pan_status != "E")
			{
				apifalied = "apifailed";
				error_code = "PAN_INVALID";
				error_msg = "PAN not valid in NSDL (pan_status=" + pan_status + ")";
			}
			else if(name_match != "Y")
			{
				apifalied = "apifailed";
				error_code = "NAME_MISMATCH";
				error_msg = "NSDL name mismatch (name=" + name_match + ")";
			}
			else if(seeding_status != "Y")
			{
				apifalied = "apifailed";
				error_code = "PAN_NOT_LINKED";
				error_msg = "NSDL PAN NOT LINKED  (seeding status=" + seeding_status + ")";
			}
		}
		else
		{
			apifalied = "apifailed";
			error_code = "API_FAILED";
			error_msg = "NSDL API Failed: " + ifnull(response_front.get("response").get("statusMsg"),"no response");
		}
	}
}
catch (e)
{
	apifalied = "apifailed";
	error_code = "EXCEPTION";
	error_msg = "NSDL exception: " + e;
}
info error_msg;
aadlink = false;
if(seeding_status == "Y")
{
	aadlink = true;
}
responce_body = {"api_name":"PAN_API","result":{"aadhaarLinked":aadlink,"aadhaarMatch":null,"aadhaarMatchInfo":"","address":"","dob":dob,"emailId":null,"firstName":first_name,"gender":"","isDirector":false,"isSalaried":null,"isSoleProp":false,"issueDate":null,"lastName":last_name,"middleName":middle_name,"mobileNo":"","name":fullname,"pan":pan_number,"profileMatch":List(),"status":pan_status}};
execution_status = "executed";
if(apifalied == "apifailed")
{
	execution_status = "failed";
	responce_body = {"error":error_msg};
}
resultMap = {"data":{"result":responce_body.get("result"),"nsdl":response_front,"execution_path":{{"request":{},"api_name":"PAN_API","time_taken":7765,"response":{"response_headers":{},"response_body":responce_body.toString(),"response_time":1796210976256,"status":200}}},"statusCode":102,"error_code":error_code,"execution_status":execution_status}};
return resultMap;
}
