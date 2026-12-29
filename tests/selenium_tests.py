"""
LUXEL Fashionware E-Commerce Platform
Automated End-to-End Test Suite — Selenium WebDriver (Chrome)
Full Customer Lifecycle: Register -> Login -> Order -> Logout
"""

import os
import time
import unittest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait, Select
from selenium.webdriver.support import expected_conditions as EC

BASE_URL = os.getenv("LUXEL_URL", "http://localhost:3000")
os.environ.setdefault("SE_AVOID_STATS", "true")
SCREENSHOT_DIR = os.path.join(os.path.dirname(__file__), "screenshots")
os.makedirs(SCREENSHOT_DIR, exist_ok=True)


class LuxelEcommerceTestSuite(unittest.TestCase):
    email = f"selenium_{int(time.time())}@luxel.pk"
    password = "TestUser@1234"
    first_name = "Selenium"
    last_name = "Tester"
    order_number = None

    @classmethod
    def setUpClass(cls):
        options = Options()
        if os.getenv("HEADLESS", "0") == "1":
            options.add_argument("--headless=new")
            options.add_argument("--window-size=1440,900")
            options.add_argument("--disable-gpu")
        else:
            options.add_argument("--start-maximized")
        options.add_argument("--no-sandbox")
        options.add_argument("--disable-dev-shm-usage")
        cls.driver = webdriver.Chrome(options=options)
        cls.driver.set_page_load_timeout(25)
        cls.wait = WebDriverWait(cls.driver, 20)

    @classmethod
    def tearDownClass(cls):
        if hasattr(cls, "driver") and cls.driver:
            cls.driver.quit()

    def snap(self, filename):
        path = os.path.join(SCREENSHOT_DIR, filename)
        self.driver.save_screenshot(path)
        return path

    def scroll_and_click(self, locator_or_el):
        el = (
            self.wait.until(EC.element_to_be_clickable(locator_or_el))
            if isinstance(locator_or_el, tuple)
            else locator_or_el
        )
        self.driver.execute_script(
            "arguments[0].scrollIntoView({block: 'center', inline: 'center'});", el
        )
        time.sleep(0.3)
        try:
            el.click()
        except Exception:
            self.driver.execute_script("arguments[0].click();", el)
        return el

    def logout_from_header(self):
        self.scroll_and_click((By.ID, "user-dropdown"))
        self.scroll_and_click(
            (By.XPATH, "//a[contains(.,'Logout')] | //button[contains(.,'Logout')]")
        )
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "a[href='/login']")))

    def test_01_register_new_customer(self):
        """TC-01: Register a new customer account cleanly and log out to test Login next."""
        self.driver.get(f"{BASE_URL}/register")
        self.wait.until(EC.visibility_of_element_located((By.ID, "reg-first-name"))).send_keys(self.first_name)
        self.driver.find_element(By.ID, "reg-last-name").send_keys(self.last_name)
        self.driver.find_element(By.ID, "reg-email").send_keys(self.email)
        self.driver.find_element(By.ID, "reg-password").send_keys(self.password)
        self.driver.find_element(By.ID, "reg-confirm-password").send_keys(self.password)
        self.scroll_and_click((By.ID, "register-submit"))

        # Registration signs the user in and redirects to /
        dropdown = self.wait.until(EC.visibility_of_element_located((By.ID, "user-dropdown")))
        self.assertIn(self.first_name, dropdown.text)
        self.snap("01_register_success.png")

        # Log out so TC-02 verifies the explicit Login flow
        self.logout_from_header()

    def test_02_login_customer(self):
        """TC-02: Log in using the newly registered customer credentials."""
        self.driver.get(f"{BASE_URL}/login")
        email_input = self.wait.until(EC.visibility_of_element_located((By.ID, "login-email")))
        email_input.clear()
        email_input.send_keys(self.email)

        pass_input = self.driver.find_element(By.ID, "login-password")
        pass_input.clear()
        pass_input.send_keys(self.password)
        self.scroll_and_click((By.ID, "login-submit"))

        dropdown = self.wait.until(EC.visibility_of_element_located((By.ID, "user-dropdown")))
        self.assertIn(self.first_name, dropdown.text)
        self.snap("02_login_success.png")

    def test_03_add_to_cart_and_place_order(self):
        """TC-03: Add product to cart, complete multi-step checkout, and place an order."""
        self.driver.get(f"{BASE_URL}/products/luxel-sky-oxford-shirt")
        self.scroll_and_click((By.ID, "add-to-cart-btn"))

        alert = self.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".alert-success")))
        self.assertIn("Added to cart", alert.text)

        badge = self.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".cart-badge")))
        self.assertGreaterEqual(int(badge.text.strip()), 1)
        self.snap("03_product_added_to_cart.png")

        # Navigate to Checkout Step 1: Shipping Address
        self.driver.get(f"{BASE_URL}/checkout")
        phone_input = self.wait.until(EC.visibility_of_element_located((By.ID, "checkout-phone")))
        if not phone_input.get_attribute("value"):
            phone_input.send_keys("+923001234567")

        self.driver.find_element(By.ID, "checkout-address1").send_keys("House 24, Street 6, Farid Town")
        self.driver.find_element(By.ID, "checkout-city").send_keys("Sahiwal")
        Select(self.driver.find_element(By.ID, "checkout-state")).select_by_visible_text("Punjab")
        self.driver.find_element(By.ID, "checkout-postal").send_keys("57000")

        self.scroll_and_click((By.XPATH, "//button[contains(.,'Continue to Payment')]"))

        # Step 2: Payment (Cash on Delivery is selected by default) -> Review Order
        self.scroll_and_click((By.XPATH, "//button[contains(.,'Review Order')]"))

        # Step 3: Place Order
        place_btn = self.wait.until(EC.element_to_be_clickable((By.ID, "place-order-btn")))
        self.snap("04_checkout_review.png")
        self.scroll_and_click(place_btn)

        # Wait for order placement API roundtrips -> /account/orders?success=ORD-...
        try:
            WebDriverWait(self.driver, 30).until(EC.url_contains("/account/orders"))
        except Exception:
            self.snap("04b_place_order_failed.png")
            alerts = [a.text for a in self.driver.find_elements(By.CSS_SELECTOR, ".alert-danger")]
            raise AssertionError(f"Did not reach /account/orders (url={self.driver.current_url}, alerts={alerts})")

        self.wait.until(EC.url_contains("success="))
        self.wait.until(
            EC.visibility_of_element_located((By.XPATH, "//*[contains(.,'Order placed successfully')]"))
        )
        self.snap("05_order_placed.png")

    def test_04_logout_customer(self):
        """TC-04: Log out from the authenticated customer session and verify session clearance."""
        self.logout_from_header()
        signin_link = self.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "a[href='/login']")))
        self.assertIn("Sign In", signin_link.text)
        token = self.driver.execute_script("return localStorage.getItem('token');")
        self.assertIsNone(token)
        self.snap("06_logged_out.png")


if __name__ == "__main__":
    import io
    import sys

    out_path = os.path.join(os.path.dirname(__file__), "selenium_output.txt")
    buf = io.StringIO()
    runner = unittest.TextTestRunner(stream=buf, verbosity=2)
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(LuxelEcommerceTestSuite)
    result = runner.run(suite)
    output = buf.getvalue()
    print(output)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("$ python tests/selenium_tests.py\n\n" + output)
    sys.exit(0 if result.wasSuccessful() else 1)
