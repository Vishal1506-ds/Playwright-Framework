import  {test,Page, expect} from '@playwright/test';
import {LoginPageSteps} from '../page-objects/page-steps/login-page-steps';
import data from '../testdata/ui/login.json';


let loginPageSteps: LoginPageSteps;

test.describe('Login Tests', () => {

    test.beforeEach(async ({page}) => {
        loginPageSteps = new LoginPageSteps(page);
    });

    //hrm-LOGIN-001 : Verify Login Page is displayed
    test('hrm-LOGIN-001  | Verify Login Page is displayed', async ({page}) => {
        const testData= data["Verify valid login"];
        await loginPageSteps.launchApplication();
        await loginPageSteps.verifyLoginPageIsDisplayed(testData.title);       
    });

    //hrm-LOGIN-002 : Verify Username | Username should be entered successfully
    test("hrm-LOGIN-002  | Username should be entered successfully", async ({page}) => {
        const testData= data["Verify valid login"];
        await loginPageSteps.launchApplication();
        await loginPageSteps.verifyUsernameField(testData.username);
    })

    //hrm-LOGIN-003 : Verify Password | Password should be entered successfully and masked
    test("hrm-LOGIN-003  | Password should be entered successfully and masked", async ({page})=>{
         const testData= data["Verify valid login"];

        await loginPageSteps.launchApplication();
        await loginPageSteps.verifyPasswordField(testData.password);
    })

    //hrm-LOGIN-004 : Login With Valid Credentials
    test("hrm-LOGIN-004  | Login With Valid Credentials", async ({page})=>{
        const testData= data["Verify valid login"];
        await loginPageSteps.launchApplication();
        await loginPageSteps.verifyUsernameField(testData.username);
        await loginPageSteps.verifyPasswordField(testData.password);
        await loginPageSteps.clickLoginButton();
        await loginPageSteps.verifySuccessfulLogin();
    })

    //hrm-LOGIN-005 : Login With Invalid Username
    test("hrm-LOGIN-005  | Login With Invalid Username", async ({page})=>{
        const testData1= data["Verify invalid login"];
          const testData2= data["Verify valid login"];
        await loginPageSteps.launchApplication();
        await loginPageSteps.verifyUsernameField(testData1.username);
        await loginPageSteps.verifyPasswordField(testData2.password);
        await loginPageSteps.clickLoginButton();   
       
    })

        // hrm-LOGIN-006 : Login With Invalid Password
    test("hrm-LOGIN-006  | Login With Invalid Password", async ({page})=>{
        const testData1= data["Verify invalid login"];
          const testData2= data["Verify valid login"];
        await loginPageSteps.launchApplication();
        await loginPageSteps.verifyUsernameField(testData2.username);
        await loginPageSteps.verifyPasswordField(testData1.password);
        await loginPageSteps.clickLoginButton();   
        

    })


        // hrm-LOGIN-007 : Login With Empty username Credentials
    test("hrm-LOGIN-007  | Login With username Empty Credentials", async ({page})=>{
         const testData= data["Verify valid login"];

        await loginPageSteps.launchApplication();
        await loginPageSteps.verifyPasswordField(testData.password);
        await loginPageSteps.clickLoginButton();
        await loginPageSteps.verifyRequiredFieldErrorMessage();

    })

    
        // hrm-LOGIN-008 : Login With Empty Password Credentials
    test("hrm-LOGIN-008  | Login With Password Empty Credentials", async ({page})=>{
         const testData= data["Verify valid login"];

        await loginPageSteps.launchApplication();
        await loginPageSteps.verifyUsernameField(testData.username);
        await loginPageSteps.clickLoginButton();
        await loginPageSteps.verifyRequiredFieldErrorMessage();

    })

    // hrm-LOGIN-009 : Verify Forgot Password Link
    test("hrm-LOGIN-009  | Verify Forgot Password Link", async ({page})=>{
        const testData= data["Verify valid login"]; 
         await loginPageSteps.launchApplication();
         await loginPageSteps.verifyForgetPasswordLink();
    })
})
